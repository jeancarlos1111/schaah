import session from 'express-session';
import type { PrismaClient } from '@prisma/client';
import prismaDefault from '../database/prisma';

export interface OpcionesSqliteSessionStore {
  prisma?: PrismaClient;
  ttlMs?: number;
  limpiezaIntervalMs?: number;
}

const TTL_POR_DEFECTO_MS = 1000 * 60 * 60 * 8; // 8 horas
const LIMPIEZA_POR_DEFECTO_MS = 1000 * 60 * 15; // 15 minutos

/**
 * Store persistente de sesiones HTTP respaldado en SQLite mediante Prisma (OWASP A05).
 * Reemplaza el `MemoryStore` volátil de `express-session` sin agregar dependencias externas.
 */
export class PrismaSessionStore extends session.Store {
  private readonly prisma: PrismaClient;
  private readonly ttlMs: number;
  private timerLimpieza: NodeJS.Timeout | null = null;

  constructor(opciones: OpcionesSqliteSessionStore = {}) {
    super();
    this.prisma = opciones.prisma || prismaDefault;
    this.ttlMs = opciones.ttlMs ?? TTL_POR_DEFECTO_MS;

    const intervalo = opciones.limpiezaIntervalMs ?? LIMPIEZA_POR_DEFECTO_MS;
    if (intervalo > 0) {
      this.timerLimpieza = setInterval(() => {
        void this.limpiarExpiradas().catch((err) => {
          console.error('[SAHAD-UBV] Error limpiando sesiones expiradas:', err);
        });
      }, intervalo);
      this.timerLimpieza.unref();
    }
  }

  private calcularExpiracion(datos: session.SessionData): Date {
    const cookie = datos?.cookie;
    if (cookie?.expires) {
      const fecha = new Date(cookie.expires);
      if (!Number.isNaN(fecha.getTime())) {
        return fecha;
      }
    }
    if (typeof cookie?.maxAge === 'number' && cookie.maxAge > 0) {
      return new Date(Date.now() + cookie.maxAge);
    }
    return new Date(Date.now() + this.ttlMs);
  }

  get = (sid: string, callback: (err: unknown, session?: session.SessionData | null) => void): void => {
    this.prisma.sesionHttp
      .findUnique({ where: { sid } })
      .then((registro) => {
        if (!registro) {
          callback(null, null);
          return;
        }
        if (registro.expiraEn.getTime() <= Date.now()) {
          void this.prisma.sesionHttp.deleteMany({ where: { sid } }).catch(() => undefined);
          callback(null, null);
          return;
        }
        try {
          const parsed = JSON.parse(registro.datos) as session.SessionData;
          callback(null, parsed);
        } catch (parseErr) {
          void this.prisma.sesionHttp.deleteMany({ where: { sid } }).catch(() => undefined);
          callback(parseErr);
        }
      })
      .catch((err) => callback(err));
  };

  set = (sid: string, sessionData: session.SessionData, callback?: (err?: unknown) => void): void => {
    const expiraEn = this.calcularExpiracion(sessionData);
    const datos = JSON.stringify(sessionData);

    this.prisma.sesionHttp
      .upsert({
        where: { sid },
        create: { sid, datos, expiraEn },
        update: { datos, expiraEn },
      })
      .then(() => callback?.())
      .catch((err) => callback?.(err));
  };

  destroy = (sid: string, callback?: (err?: unknown) => void): void => {
    this.prisma.sesionHttp
      .deleteMany({ where: { sid } })
      .then(() => callback?.())
      .catch((err) => callback?.(err));
  };

  touch = (sid: string, sessionData: session.SessionData, callback?: (err?: unknown) => void): void => {
    const expiraEn = this.calcularExpiracion(sessionData);
    this.prisma.sesionHttp
      .updateMany({
        where: { sid },
        data: { expiraEn },
      })
      .then(() => callback?.())
      .catch((err) => callback?.(err));
  };

  async limpiarExpiradas(ahora: Date = new Date()): Promise<number> {
    const resultado = await this.prisma.sesionHttp.deleteMany({
      where: { expiraEn: { lte: ahora } },
    });
    return resultado.count;
  }

  detenerLimpieza(): void {
    if (this.timerLimpieza) {
      clearInterval(this.timerLimpieza);
      this.timerLimpieza = null;
    }
  }
}
