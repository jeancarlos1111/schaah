import { test, expect } from '@playwright/test';
import { CREDENCIALES, iniciarSesion, irPorMenu, obtenerOpcionesMenu } from './helpers';

test.describe('Flujo Completo Rol 2: PLANIFICADOR / Socioacadémico (docs/FLUJO_POR_ROLES.md)', () => {
  test('recorre todas sus pantallas: verifica 7 opciones de menú, 403 en Admin, crea/edita sin toggles en Espacios y Mallas, consulta Oferta/Inconsistencias y habilita ventana del período 2026-II', async ({
    page,
  }) => {
    await iniciarSesion(page, CREDENCIALES.planificador);

    // 1. Verificar menú de Planificador (7 opciones: sin Usuarios ni Auditoría)
    const menu = await obtenerOpcionesMenu(page);
    expect(menu).toEqual([
      'Tablero',
      'Mallas',
      'Docentes',
      'Espacios',
      'Períodos',
      'Horarios',
      'Normativa',
    ]);

    // 2. Bloqueos RBAC 403 en rutas exclusivas de Administrador
    for (const rutaAdmin of ['/usuarios', '/roles', '/auditoria']) {
      const resp = await page.goto(rutaAdmin);
      expect(resp?.status(), `Planificador debe recibir 403 en ${rutaAdmin}`).toBe(403);
    }

    // 3. Volver al Tablero y navegar a Espacios: puede crear/editar, pero NO tiene botones de toggle
    await page.goto('/');
    await irPorMenu(page, 'Espacios');
    await expect(page).toHaveURL(/\/espacios/);
    await expect(page.locator('button[uk-toggle="target: #modal-nueva-aula"]')).toBeVisible();
    await expect(page.locator('button[uk-toggle="target: #modal-nueva-sede"]')).toBeVisible();
    await expect(page.locator('#espacios-table form[action*="/toggle"]')).toHaveCount(0);

    // 4. Mallas (/curriculo): ve todos los PFG y puede crear PFG/UC, pero sin botón toggle
    await irPorMenu(page, 'Mallas');
    await expect(page).toHaveURL(/\/curriculo/);
    await expect(page.locator('button[uk-toggle="target: #modal-nuevo-pfg"]')).toBeVisible();
    await expect(page.locator('form[action*="/toggle"]')).toHaveCount(0);

    // 5. Docentes (/docentes): puede editar docentes y ver disponibilidad, pero sin botón Suspender/Activar
    await irPorMenu(page, 'Docentes');
    await expect(page).toHaveURL(/\/docentes/);
    await expect(page.locator('form[action*="/docentes/"][action$="/toggle"]')).toHaveCount(0);
    await expect(page.locator('a[href*="/disponibilidad"]').first()).toBeVisible();

    // 6. Períodos (/periodos): Socioacadémico revisa la oferta y habilita la ventana cambiando 2026-II a PLANIFICACION
    await irPorMenu(page, 'Períodos');
    await expect(page).toHaveURL(/\/periodos/);
    await expect(page.locator('#periodos-table')).toContainText('2026-II');
    await expect(page.locator('#periodos-table')).toContainText('BORRADOR');

    // Abrir la pantalla de Oferta (/periodos/:id/oferta) y verificar que el Planificador sí tiene acceso a importar/exportar e inconsistencias
    await page.locator('#periodos-table a[href*="/oferta"]').first().click();
    await expect(page).toHaveURL(/\/periodos\/[^/]+\/oferta/);
    await expect(page.locator('h1.page-title')).toContainText('Oferta de Carga Horaria');
    await expect(page.locator('a[href*="/oferta/exportar.xlsx"]').first()).toBeVisible();
    await expect(page.locator('a[href*="/oferta/inconsistencias"]').first()).toBeVisible();

    // Entrar a Inconsistencias (/periodos/:id/oferta/inconsistencias)
    await page.locator('a[href*="/oferta/inconsistencias"]').first().click();
    await expect(page).toHaveURL(/\/oferta\/inconsistencias/);
    await expect(page.locator('h1.page-title')).toContainText('Inconsistencias de la Oferta');

    // Regresar a Períodos y habilitar la ventana de oferta académica (BORRADOR -> PLANIFICACION)
    await irPorMenu(page, 'Períodos');
    const btnFase = page.locator('#periodos-table button[title="Cambiar Estado del Período"]').first();
    await btnFase.click();
    const formPlanificacion = page.locator(
      'form[action*="/periodos/"][action$="/estado"]:has(input[name="estado"][value="PLANIFICACION"])'
    );
    await formPlanificacion.evaluate((form: HTMLFormElement) => form.submit());
    await page.waitForURL(/\/periodos/);
    await expect(page.locator('#periodos-table')).toContainText('PLANIFICACION');
  });
});
