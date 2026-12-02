import { NextFunction, Request, RequestHandler, Response } from 'express';

export interface OpcionesRateLimiter {
  windowMs: number;
  max: number;
  mensaje: string;
  keyGenerator?: (req: Request) => string;
  onLimitReached?: (req: Request, res: Response, retryAfterSec: number) => void;
}

export interface RateLimiterConReset extends RequestHandler {
  reset(): void;
}

interface RegistroVentana {
  conteo: number;
  expiraEn: number;
}

/**
 * Rate limiter en memoria con ventana fija y limpieza automática (OWASP A04 / A07).
 * Sin dependencias externas; expone `reset()` para pruebas deterministas.
 */
export function crearRateLimiter(opciones: OpcionesRateLimiter): RateLimiterConReset {
  const registros = new Map<string, RegistroVentana>();
  const keyGenerator =
    opciones.keyGenerator ||
    ((req: Request) => req.ip || req.socket?.remoteAddress || 'unknown');

  const limpiarExpirados = (ahora: number) => {
    for (const [clave, entry] of registros.entries()) {
      if (entry.expiraEn <= ahora) {
        registros.delete(clave);
      }
    }
  };

  const middleware = ((req: Request, res: Response, next: NextFunction) => {
    const ahora = Date.now();
    if (registros.size > 500) {
      limpiarExpirados(ahora);
    }

    const clave = keyGenerator(req);
    let registro = registros.get(clave);

    if (!registro || registro.expiraEn <= ahora) {
      registro = { conteo: 0, expiraEn: ahora + opciones.windowMs };
      registros.set(clave, registro);
    }

    registro.conteo += 1;
    const restante = Math.max(0, opciones.max - registro.conteo);
    const retryAfterSec = Math.max(1, Math.ceil((registro.expiraEn - ahora) / 1000));

    res.setHeader('X-RateLimit-Limit', String(opciones.max));
    res.setHeader('X-RateLimit-Remaining', String(restante));

    if (registro.conteo > opciones.max) {
      res.setHeader('Retry-After', String(retryAfterSec));

      if (opciones.onLimitReached) {
        opciones.onLimitReached(req, res, retryAfterSec);
        return;
      }

      const esperaJson =
        Boolean(req.headers.accept?.includes('application/json')) ||
        Boolean(req.headers['content-type']?.includes('application/json'));

      if (esperaJson) {
        res.status(429).json({ ok: false, success: false, error: opciones.mensaje });
        return;
      }

      res.status(429).render('pages/error', {
        title: 'Demasiadas Solicitudes',
        statusCode: 429,
        mensaje: opciones.mensaje,
      });
      return;
    }

    next();
  }) as RateLimiterConReset;

  middleware.reset = () => {
    registros.clear();
  };

  return middleware;
}
