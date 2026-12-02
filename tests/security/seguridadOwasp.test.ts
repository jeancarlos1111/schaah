import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import ejs from 'ejs';
import path from 'path';
import {
  compararTokensCsrf,
  csrfMiddleware,
  extraerTokenCsrf,
  generarTokenCsrf,
} from '../../src/core/security/csrf';
import {
  construirPoliticaCsp,
  securityHeadersMiddleware,
} from '../../src/core/security/securityHeaders';
import { crearRateLimiter } from '../../src/core/security/rateLimiter';
import { obtenerSecretoSesion } from '../../src/core/security/sessionConfig';
import { RAIZ_PROYECTO } from '../helpers/baseTemporal';

function crearMockRes() {
  const headers = new Map<string, string>();
  const res: Partial<Response> & {
    _status: number;
    _json: unknown;
    _rendered: { view: string; data: unknown } | null;
    _sent: unknown;
    _headers: Map<string, string>;
  } = {
    locals: {},
    _status: 200,
    _json: null,
    _rendered: null,
    _sent: null,
    _headers: headers,
    setHeader(name: string, value: string | number | readonly string[]) {
      headers.set(name.toLowerCase(), String(value));
      return this as Response;
    },
    status(code: number) {
      this._status = code;
      return this as Response;
    },
    json(payload: unknown) {
      this._json = payload;
      return this as Response;
    },
    send(payload: unknown) {
      this._sent = payload;
      return this as Response;
    },
    render(view: string, data?: object) {
      this._rendered = { view, data };
    },
  };
  return res;
}

function crearMockReq(overrides: Partial<Request> = {}): Request {
  const rawHeaders: Record<string, string> = {};
  if (overrides.headers) {
    for (const [k, v] of Object.entries(overrides.headers)) {
      if (typeof v === 'string') rawHeaders[k.toLowerCase()] = v;
    }
  }
  return {
    method: 'GET',
    headers: rawHeaders,
    body: {},
    query: {},
    ip: '127.0.0.1',
    secure: false,
    session: {} as Request['session'],
    get(name: string) {
      return rawHeaders[name.toLowerCase()];
    },
    ...overrides,
  } as unknown as Request;
}

describe('Protección CSRF (OWASP A01)', () => {
  it('genera tokens hexadecimales únicos de 256 bits y los compara en tiempo constante', () => {
    const t1 = generarTokenCsrf();
    const t2 = generarTokenCsrf();
    expect(t1).toMatch(/^[a-f0-9]{64}$/);
    expect(t1).not.toBe(t2);
    expect(compararTokensCsrf(t1, t1)).toBe(true);
    expect(compararTokensCsrf(t1, t2)).toBe(false);
    expect(compararTokensCsrf(t1, '')).toBe(false);
    expect(compararTokensCsrf(t1, t1.slice(0, 10))).toBe(false);
  });

  it('inicializa csrfToken en sesión y res.locals en peticiones GET', () => {
    const req = crearMockReq({ method: 'GET' });
    const res = crearMockRes();
    const next = vi.fn();

    csrfMiddleware(req, res as unknown as Response, next as unknown as NextFunction);

    expect(next).toHaveBeenCalledOnce();
    expect(req.session.csrfToken).toMatch(/^[a-f0-9]{64}$/);
    expect(res.locals?.csrfToken).toBe(req.session.csrfToken);
  });

  it('rechaza POST sin token CSRF con 403 en JSON, HTMX y HTML', () => {
    const token = generarTokenCsrf();

    // JSON
    const reqJson = crearMockReq({
      method: 'POST',
      headers: { accept: 'application/json' },
      session: { csrfToken: token } as Request['session'],
    });
    const resJson = crearMockRes();
    const nextJson = vi.fn();
    csrfMiddleware(reqJson, resJson as unknown as Response, nextJson as unknown as NextFunction);
    expect(nextJson).not.toHaveBeenCalled();
    expect(resJson._status).toBe(403);
    expect((resJson._json as { ok: boolean }).ok).toBe(false);

    // HTMX
    const reqHtmx = crearMockReq({
      method: 'POST',
      headers: { 'hx-request': 'true' },
      session: { csrfToken: token } as Request['session'],
    });
    const resHtmx = crearMockRes();
    csrfMiddleware(reqHtmx, resHtmx as unknown as Response, vi.fn() as unknown as NextFunction);
    expect(resHtmx._status).toBe(403);
    expect(String(resHtmx._sent)).toContain('CSRF');

    // HTML estándar
    const reqHtml = crearMockReq({
      method: 'POST',
      session: { csrfToken: token } as Request['session'],
    });
    const resHtml = crearMockRes();
    csrfMiddleware(reqHtml, resHtml as unknown as Response, vi.fn() as unknown as NextFunction);
    expect(resHtml._status).toBe(403);
    expect(resHtml._rendered?.view).toBe('pages/error');
  });

  it('permite POST cuando el token coincide en cabecera, body o query (multipart)', () => {
    const token = generarTokenCsrf();

    const casos = [
      crearMockReq({
        method: 'POST',
        headers: { 'x-csrf-token': token },
        session: { csrfToken: token } as Request['session'],
      }),
      crearMockReq({
        method: 'POST',
        body: { _csrf: token },
        session: { csrfToken: token } as Request['session'],
      }),
      crearMockReq({
        method: 'POST',
        query: { _csrf: token },
        session: { csrfToken: token } as Request['session'],
      }),
    ];

    for (const req of casos) {
      expect(extraerTokenCsrf(req)).toBe(token);
      const res = crearMockRes();
      const next = vi.fn();
      csrfMiddleware(req, res as unknown as Response, next as unknown as NextFunction);
      expect(next).toHaveBeenCalledOnce();
    }
  });
});

describe('Cabeceras de seguridad y CSP (OWASP A05 / XSS)', () => {
  it('establece CSP, X-Frame-Options, nosniff, Referrer-Policy y Permissions-Policy', () => {
    const req = crearMockReq({ secure: true });
    const res = crearMockRes();
    const next = vi.fn();

    securityHeadersMiddleware(req, res as unknown as Response, next as unknown as NextFunction);

    expect(next).toHaveBeenCalledOnce();
    const csp = res._headers.get('content-security-policy');
    expect(csp).toBe(construirPoliticaCsp());
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("form-action 'self'");
    expect(res._headers.get('x-content-type-options')).toBe('nosniff');
    expect(res._headers.get('x-frame-options')).toBe('DENY');
    expect(res._headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(res._headers.get('strict-transport-security')).toContain('max-age=31536000');
  });
});

describe('Rate Limiter (OWASP A04 / A07)', () => {
  it('bloquea con 429 al superar el máximo por IP y aísla clientes distintos', () => {
    const limiter = crearRateLimiter({
      windowMs: 60_000,
      max: 2,
      mensaje: 'Demasiados intentos',
    });

    const hacerPeticion = (ip: string) => {
      const req = crearMockReq({ method: 'POST', ip, headers: { accept: 'application/json' } });
      const res = crearMockRes();
      const next = vi.fn();
      limiter(req, res as unknown as Response, next as unknown as NextFunction);
      return { res, next };
    };

    expect(hacerPeticion('10.0.0.1').next).toHaveBeenCalledOnce();
    expect(hacerPeticion('10.0.0.1').next).toHaveBeenCalledOnce();

    const bloqueada = hacerPeticion('10.0.0.1');
    expect(bloqueada.next).not.toHaveBeenCalled();
    expect(bloqueada.res._status).toBe(429);
    expect(bloqueada.res._headers.get('retry-after')).toBeDefined();

    // Otra IP no queda bloqueada
    expect(hacerPeticion('10.0.0.2').next).toHaveBeenCalledOnce();

    limiter.reset();
    expect(hacerPeticion('10.0.0.1').next).toHaveBeenCalledOnce();
  });
});

describe('Secreto de sesión (OWASP A02 / A05)', () => {
  it('rechaza secreto por defecto o corto en producción y acepta secreto fuerte', () => {
    expect(() => obtenerSecretoSesion({ NODE_ENV: 'production' })).toThrow();
    expect(() =>
      obtenerSecretoSesion({ NODE_ENV: 'production', SESSION_SECRET: 'sahad_default_secret_dev' })
    ).toThrow();
    expect(() =>
      obtenerSecretoSesion({ NODE_ENV: 'production', SESSION_SECRET: 'corto123' })
    ).toThrow();

    const secretoValido = 'a'.repeat(40);
    expect(obtenerSecretoSesion({ NODE_ENV: 'production', SESSION_SECRET: secretoValido })).toBe(
      secretoValido
    );
  });
});

describe('Plantillas EJS: CSRF y prevención de XSS', () => {
  it('login.ejs incluye input oculto _csrf', async () => {
    const html = await ejs.renderFile(path.join(RAIZ_PROYECTO, 'src/views/pages/auth/login.ejs'), {
      title: 'Iniciar Sesión',
      error: null,
      email: '',
      csrfToken: 'token-prueba-123',
    });
    expect(html).toContain('name="_csrf" value="token-prueba-123"');
  });

  it('error.ejs usa formulario POST con _csrf para cerrar sesión en lugar de enlace GET', async () => {
    const html = await ejs.renderFile(path.join(RAIZ_PROYECTO, 'src/views/pages/error.ejs'), {
      title: 'Acceso Denegado',
      statusCode: 403,
      mensaje: 'Sin permisos',
      csrfToken: 'token-error-456',
    });
    expect(html).toContain('action="/logout" method="POST"');
    expect(html).toContain('name="_csrf" value="token-error-456"');
    expect(html).not.toContain('href="/logout"');
  });

  it('matriz.ejs escapa </script> dentro de FORMATO_OFICIAL_DATA para evitar script-breakout XSS', async () => {
    const fs = await import('fs');
    const contenido = fs.readFileSync(
      path.join(RAIZ_PROYECTO, 'src/views/pages/horarios/matriz.ejs'),
      'utf8'
    );
    expect(contenido).toContain(".replace(/</g, '\\\\u003c')");
    expect(contenido).not.toContain('feedbackDiv.innerHTML = `<div class="alert-clean-warning">${res.advertencias');
  });
});
