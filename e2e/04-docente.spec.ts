import { test, expect } from '@playwright/test';
import { CREDENCIALES, iniciarSesion, irPorMenu, obtenerOpcionesMenu } from './helpers';

test.describe('Flujo Completo Rol 4: DOCENTE (docs/FLUJO_POR_ROLES.md)', () => {
  test('recorre todas sus pantallas permitidas: Tablero docente, Mi Disponibilidad (sin motivo + historial), Horarios exclusivos, Normativa propia y verifica todos los bloqueos 403 y redirecciones', async ({
    page,
  }) => {
    await iniciarSesion(page, CREDENCIALES.docente);

    // 1. Verificar menú exclusivo de Docente (exactamente 4 opciones)
    const menu = await obtenerOpcionesMenu(page);
    expect(menu).toEqual(['Tablero', 'Mi Disponibilidad', 'Horarios', 'Normativa']);

    // Tablero docente muestra accesos propios y NO muestra enlaces a Espacios ni Docentes
    await expect(page.locator('a[href="/mi-disponibilidad"]').first()).toBeVisible();
    await expect(page.locator('a[href="/espacios"]')).toHaveCount(0);
    await expect(page.locator('a[href="/docentes"]')).toHaveCount(0);

    // 2. Rutas prohibidas devuelven HTTP 403
    for (const rutaProhibida of [
      '/usuarios',
      '/roles',
      '/auditoria',
      '/docentes',
      '/docentes/carga-consolidada',
      '/espacios',
      '/curriculo',
    ]) {
      const resp = await page.goto(rutaProhibida);
      expect(resp?.status(), `Docente debe recibir 403 en ${rutaProhibida}`).toBe(403);
    }

    // 3. Intentar entrar a /periodos redirige al docente a su horario con aviso oficial
    await page.goto('/periodos');
    await expect(page).toHaveURL(/\/horarios\?tipo=DOCENTE/);
    await expect(page.locator('body')).toContainText('Prof. Carlos Gómez');

    // 4. Mi Disponibilidad (/mi-disponibilidad): navega por menú, edita su disponibilidad sin motivo y verifica historial
    await irPorMenu(page, 'Mi Disponibilidad');
    await expect(page).toHaveURL(/\/docentes\/[^/]+\/disponibilidad/);
    await expect(page.locator('h1.page-title')).toContainText('Carlos Gómez');
    await expect(page.locator('#disp-motivo')).toHaveCount(0);
    await expect(page.locator('body')).toContainText('Máx. Piso 1');
    await expect(page.locator('body')).toContainText('Días acordados: LUNES, MIERCOLES, VIERNES');

    // Activar bloque adicional en viernes tarde y guardar
    const celdaViernesTarde = page.locator('.disp-cell[data-dia="VIERNES"][data-inicio="12:30"]');
    await celdaViernesTarde.click();
    await page.locator('button', { hasText: 'Guardar Cambios' }).first().click();
    await page.waitForURL(/\/disponibilidad/);
    await expect(page.locator('#historial-disponibilidad')).toContainText('carlos.gomez@ubv.edu.ve');

    // 5. Horarios (/horarios): navega por menú y verifica que solo ve su propio horario
    await irPorMenu(page, 'Horarios');
    await expect(page).toHaveURL(/\/horarios\?tipo=DOCENTE/);
    await expect(page.locator('#select-entidad')).toHaveCount(0);
    await expect(page.locator('#select-pfg')).toHaveCount(0);
    await expect(page.locator('a', { hasText: 'Por Aula Física' })).toHaveCount(0);
    await expect(page.locator('button[onclick="abrirModalSolver()"]')).toHaveCount(0);
    await expect(page.locator('button[onclick="exportarHorarioPDF()"]')).toBeVisible();

    // 6. Normativa (/reportes): navega por menú y verifica que solo ofrece reportes propios (nunca carga consolidada ni inconsistencias)
    await irPorMenu(page, 'Normativa');
    await expect(page).toHaveURL(/\/reportes/);
    await expect(page.locator('#normativa-reportes')).toContainText('disponibilidad');
    await expect(page.locator('#normativa-reportes a[href="/docentes/carga-consolidada"]')).toHaveCount(0);
    await expect(page.locator('#normativa-reportes a[href*="inconsistencias.xlsx"]')).toHaveCount(0);
  });
});
