import { NextFunction, Request, Response } from 'express';

/**
 * Construye la política Content-Security-Policy (CSP) de SAHAD-UBV.
 * Bloquea scripts de orígenes no autorizados, `object-src`, `base-uri`,
 * clickjacking (`frame-ancestors 'none'`) y envíos de formularios externos.
 */
export function construirPoliticaCsp(): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; ');
}

const POLITICA_CSP = construirPoliticaCsp();

/**
 * Middleware de cabeceras de seguridad HTTP (OWASP A05 / defensa en profundidad XSS).
 */
export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Content-Security-Policy', POLITICA_CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');

  if (process.env.NODE_ENV === 'production' || req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  next();
}
