import { Page, expect } from '@playwright/test';

export const CREDENCIALES = {
  administrador: { email: 'admin@ubv.edu.ve', password: 'ubv2026' },
  planificador: { email: 'planificador@ubv.edu.ve', password: 'ubv2026' },
  coordinador: { email: 'coord.informatica@ubv.edu.ve', password: 'ubv2026' },
  docente: { email: 'carlos.gomez@ubv.edu.ve', password: 'ubv2026' },
};

const PAUSA_DEMO_MS = Number(process.env.E2E_DEMO_PAUSE || (Number(process.env.E2E_SLOW_MO || 0) > 0 ? 1800 : 0));

/**
 * En modo demo (`pnpm test:e2e:demo`), muestra un banner discreto en la esquina inferior
 * izquierda indicando el paso actual y hace una pausa legible para que el video muestre con
 * claridad qué pantalla, modal o validación se está ejecutando.
 * En modo normal (`pnpm test:e2e`) no agrega retraso alguno.
 */
export async function mostrarPaso(page: Page, tituloPaso: string, pausaMs = PAUSA_DEMO_MS) {
  if (pausaMs <= 0) return;
  await page.evaluate((texto) => {
    let banner = document.getElementById('sahad-e2e-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'sahad-e2e-banner';
      Object.assign(banner.style, {
        position: 'fixed',
        bottom: '16px',
        left: '16px',
        zIndex: '99999',
        background: 'rgba(13, 17, 23, 0.92)',
        color: '#f0f6fc',
        border: '1px solid #3b82f6',
        borderLeft: '4px solid #3b82f6',
        borderRadius: '8px',
        padding: '10px 16px',
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
        fontSize: '14px',
        fontWeight: '600',
        boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
        pointerEvents: 'none',
        maxWidth: '680px',
      });
      document.body.appendChild(banner);
    }
    banner.textContent = texto;
  }, tituloPaso);
  await page.waitForTimeout(pausaMs);
}

/**
 * Inicia sesión real enviando el formulario /login en el navegador y espera el menú principal.
 */
export async function iniciarSesion(page: Page, credencial: { email: string; password: string }) {
  await page.goto('/logout');
  await expect(page).toHaveURL(/\/login/);
  await mostrarPaso(page, `Iniciando sesión: ${credencial.email}`, PAUSA_DEMO_MS > 0 ? 1000 : 0);
  await page.locator('#email').fill(credencial.email);
  await page.locator('#password').fill(credencial.password);
  await page.locator('form[action="/login"] button[type="submit"]').click();
  await expect(page.locator('nav.header-nav')).toBeVisible();
  await mostrarPaso(page, `Sesión iniciada (${credencial.email}) — Tablero principal`);
}

/**
 * Navega haciendo clic real en un enlace de la barra de menú superior (.header-nav).
 */
export async function irPorMenu(page: Page, textoEnlace: string) {
  const link = page.locator('nav.header-nav a.nav-link', { hasText: textoEnlace }).first();
  await expect(link).toBeVisible();
  await link.click();
  await page.waitForLoadState('networkidle');
  await mostrarPaso(page, `Navegando a: ${textoEnlace}`);
}

/**
 * Devuelve la lista exacta de textos de los enlaces visibles en la barra de navegación principal (.header-nav).
 */
export async function obtenerOpcionesMenu(page: Page): Promise<string[]> {
  const links = page.locator('nav.header-nav a.nav-link');
  const count = await links.count();
  const textos: string[] = [];
  for (let i = 0; i < count; i++) {
    const t = (await links.nth(i).innerText()).trim();
    if (t) textos.push(t);
  }
  return textos;
}
