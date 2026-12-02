import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { SessionData } from 'express-session';
import { PrismaSessionStore } from '../../src/core/security/sqliteSessionStore';
import { construirPoliticaCsp } from '../../src/core/security/securityHeaders';
import { BaseTemporal, crearBaseTemporal, RAIZ_PROYECTO } from '../helpers/baseTemporal';

function promGet(store: PrismaSessionStore, sid: string): Promise<SessionData | null | undefined> {
  return new Promise((resolve, reject) => {
    store.get(sid, (err, sess) => (err ? reject(err) : resolve(sess)));
  });
}

function promSet(store: PrismaSessionStore, sid: string, data: SessionData): Promise<void> {
  return new Promise((resolve, reject) => {
    store.set(sid, data, (err) => (err ? reject(err) : resolve()));
  });
}

function promDestroy(store: PrismaSessionStore, sid: string): Promise<void> {
  return new Promise((resolve, reject) => {
    store.destroy(sid, (err) => (err ? reject(err) : resolve()));
  });
}

function promTouch(store: PrismaSessionStore, sid: string, data: SessionData): Promise<void> {
  return new Promise((resolve, reject) => {
    store.touch(sid, data, (err) => (err ? reject(err) : resolve()));
  });
}

describe('PrismaSessionStore en SQLite (OWASP A05)', () => {
  let base: BaseTemporal;
  let storeA: PrismaSessionStore;
  let storeB: PrismaSessionStore;

  beforeAll(() => {
    base = crearBaseTemporal('sahad-session-store-');
    storeA = new PrismaSessionStore({ prisma: base.prisma, limpiezaIntervalMs: 0 });
    storeB = new PrismaSessionStore({ prisma: base.prisma, limpiezaIntervalMs: 0 });
  });

  afterAll(async () => {
    storeA.detenerLimpieza();
    storeB.detenerLimpieza();
    await base.cerrar();
  });

  it('persiste sesiones en SQLite entre instancias distintas y soporta touch y destroy', async () => {
    const sid = 'sid-persistente-01';
    const expiraInicial = new Date(Date.now() + 60_000);
    const datos = {
      cookie: { originalMaxAge: 60_000, expires: expiraInicial, httpOnly: true, path: '/' },
      csrfToken: 'csrf-abc-123',
    } as unknown as SessionData;

    await promSet(storeA, sid, datos);

    // Leer desde otra instancia del store demuestra persistencia real fuera de RAM
    const recuperada = await promGet(storeB, sid);
    expect(recuperada?.csrfToken).toBe('csrf-abc-123');

    // Touch actualiza fecha de expiración
    const expiraExtendida = new Date(Date.now() + 300_000);
    await promTouch(storeB, sid, {
      ...datos,
      cookie: { ...datos.cookie, expires: expiraExtendida },
    } as SessionData);
    const registro = await base.prisma.sesionHttp.findUnique({ where: { sid } });
    expect(registro?.expiraEn.getTime()).toBeGreaterThan(expiraInicial.getTime());

    // Destroy elimina la sesión
    await promDestroy(storeA, sid);
    expect(await promGet(storeB, sid)).toBeNull();
  });

  it('ignora sesiones expiradas al leer y las purga con limpiarExpiradas()', async () => {
    const sidVencida = 'sid-vencida-01';
    const sidVigente = 'sid-vigente-01';

    await promSet(storeA, sidVencida, {
      cookie: { originalMaxAge: 1, expires: new Date(Date.now() - 10_000), path: '/' },
      csrfToken: 'old',
    } as unknown as SessionData);

    await promSet(storeA, sidVigente, {
      cookie: { originalMaxAge: 60_000, expires: new Date(Date.now() + 60_000), path: '/' },
      csrfToken: 'fresh',
    } as unknown as SessionData);

    expect(await promGet(storeA, sidVencida)).toBeNull();

    // Reinsertar vencida para verificar limpieza masiva
    await base.prisma.sesionHttp.create({
      data: {
        sid: 'sid-vencida-02',
        datos: '{}',
        expiraEn: new Date(Date.now() - 5_000),
      },
    });

    const eliminadas = await storeA.limpiarExpiradas();
    expect(eliminadas).toBeGreaterThanOrEqual(1);
    expect(await promGet(storeA, sidVigente)).not.toBeNull();
  });
});

describe('Self-hosting + SRI de HTMX y UIkit (OWASP A08)', () => {
  const assets = [
    { rutaPublica: '/css/vendor/uikit.min.css', archivo: 'src/public/css/vendor/uikit.min.css' },
    { rutaPublica: '/js/vendor/htmx.min.js', archivo: 'src/public/js/vendor/htmx.min.js' },
    { rutaPublica: '/js/vendor/uikit.min.js', archivo: 'src/public/js/vendor/uikit.min.js' },
    { rutaPublica: '/js/vendor/uikit-icons.min.js', archivo: 'src/public/js/vendor/uikit-icons.min.js' },
  ];

  it('los archivos vendor existen localmente y su hash SHA-384 coincide con integrity en main.ejs y login.ejs', () => {
    const mainEjs = fs.readFileSync(path.join(RAIZ_PROYECTO, 'src/views/layouts/main.ejs'), 'utf8');
    const loginEjs = fs.readFileSync(path.join(RAIZ_PROYECTO, 'src/views/pages/auth/login.ejs'), 'utf8');

    for (const asset of assets) {
      const rutaAbs = path.join(RAIZ_PROYECTO, asset.archivo);
      expect(fs.existsSync(rutaAbs)).toBe(true);
      const contenido = fs.readFileSync(rutaAbs);
      expect(contenido.length).toBeGreaterThan(10_000);

      const sri = `sha384-${crypto.createHash('sha384').update(contenido).digest('base64')}`;
      expect(mainEjs).toContain(`${asset.rutaPublica}" integrity="${sri}" crossorigin="anonymous"`);

      if (!asset.rutaPublica.includes('htmx')) {
        expect(loginEjs).toContain(`${asset.rutaPublica}" integrity="${sri}" crossorigin="anonymous"`);
      }
    }
  });

  it('elimina dependencias de CDN externos (unpkg, jsdelivr) en vistas y CSP', () => {
    const mainEjs = fs.readFileSync(path.join(RAIZ_PROYECTO, 'src/views/layouts/main.ejs'), 'utf8');
    const loginEjs = fs.readFileSync(path.join(RAIZ_PROYECTO, 'src/views/pages/auth/login.ejs'), 'utf8');
    const csp = construirPoliticaCsp();

    for (const texto of [mainEjs, loginEjs, csp]) {
      expect(texto).not.toContain('unpkg.com');
      expect(texto).not.toContain('cdn.jsdelivr.net');
    }
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
  });
});
