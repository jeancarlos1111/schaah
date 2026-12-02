import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';

const METODOS_SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Genera un token CSRF criptográficamente seguro de 256 bits (64 caracteres hex). */
export function generarTokenCsrf(): string {
  return crypto.randomBytes(32).toString('hex');
}

/** Comparación en tiempo constante para evitar ataques de temporización sobre tokens CSRF. */
export function compararTokensCsrf(esperado: string, recibido: string): boolean {
  if (!esperado || !recibido) return false;
  const bufEsperado = Buffer.from(esperado, 'utf8');
  const bufRecibido = Buffer.from(recibido, 'utf8');
  if (bufEsperado.length !== bufRecibido.length) return false;
  return crypto.timingSafeEqual(bufEsperado, bufRecibido);
}

/**
 * Extrae el token CSRF enviado por el cliente en orden de prioridad:
 * 1. Cabecera `X-CSRF-Token` / `CSRF-Token` (fetch y HTMX)
 * 2. Campo de formulario `req.body._csrf` (HTML POST)
 * 3. Query param `req.query._csrf` (formularios `multipart/form-data` antes de Multer)
 */
export function extraerTokenCsrf(req: Request): string | null {
  const headerToken = req.get?.('x-csrf-token') || req.get?.('csrf-token');
  if (typeof headerToken === 'string' && headerToken.trim().length > 0) {
    return headerToken.trim();
  }

  const bodyToken = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>)._csrf : undefined;
  if (typeof bodyToken === 'string' && bodyToken.trim().length > 0) {
    return bodyToken.trim();
  }

  const queryToken = req.query && typeof req.query === 'object' ? (req.query as Record<string, unknown>)._csrf : undefined;
  if (typeof queryToken === 'string' && queryToken.trim().length > 0) {
    return queryToken.trim();
  }

  return null;
}

/** Obtiene el token CSRF de la sesión actual o genera uno nuevo si no existe. */
export function obtenerOInicializarTokenCsrf(req: Request): string {
  if (!req.session) {
    throw new Error('express-session debe inicializarse antes de csrfMiddleware.');
  }
  if (!req.session.csrfToken) {
    req.session.csrfToken = generarTokenCsrf();
  }
  return req.session.csrfToken;
}

/**
 * Middleware de protección CSRF (Synchronizer Token Pattern - OWASP A01).
 * Inyecta `res.locals.csrfToken` en todas las vistas y exige token válido en métodos mutantes.
 */
export function csrfMiddleware(req: Request, res: Response, next: NextFunction): void {
  const tokenEsperado = obtenerOInicializarTokenCsrf(req);
  res.locals.csrfToken = tokenEsperado;

  const metodo = (req.method || 'GET').toUpperCase();
  if (METODOS_SEGUROS.has(metodo)) {
    return next();
  }

  const tokenRecibido = extraerTokenCsrf(req);
  if (tokenRecibido && compararTokensCsrf(tokenEsperado, tokenRecibido)) {
    return next();
  }

  const mensaje = 'Token de seguridad CSRF inválido o ausente. Recargue la página e intente nuevamente.';
  const esperaJson =
    Boolean(req.headers.accept?.includes('application/json')) ||
    Boolean(req.headers['content-type']?.includes('application/json'));

  if (esperaJson) {
    res.status(403).json({ ok: false, success: false, error: mensaje });
    return;
  }

  if (req.headers['hx-request']) {
    res.status(403).send(`<div class="alert-clean-danger">${mensaje}</div>`);
    return;
  }

  res.status(403).render('pages/error', {
    title: 'Solicitud Rechazada',
    statusCode: 403,
    mensaje,
  });
}
