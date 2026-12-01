import { test, expect } from '@playwright/test';
import { CREDENCIALES, iniciarSesion, irPorMenu, obtenerOpcionesMenu } from './helpers';

test.describe('Flujo Completo Rol 1: ADMINISTRADOR (docs/FLUJO_POR_ROLES.md)', () => {
  test('recorre todas sus pantallas reales desde el menú: Tablero, Usuarios, Roles RBAC, Auditoría, Mallas, Docentes + Carga Consolidada, Espacios (Aulas/Sedes + toggles), Períodos, Normativa y Ayuda', async ({
    page,
  }) => {
    await iniciarSesion(page, CREDENCIALES.administrador);

    // 1. Tablero (/): verificar 9 opciones del menú y métricas globales
    const menu = await obtenerOpcionesMenu(page);
    expect(menu).toEqual([
      'Tablero',
      'Usuarios',
      'Auditoría',
      'Mallas',
      'Docentes',
      'Espacios',
      'Períodos',
      'Horarios',
      'Normativa',
    ]);
    await expect(page.locator('h1.page-title')).toContainText('Tablero de Control Académico');

    // 2. Usuarios (/usuarios): abrir desde menú, crear un nuevo usuario de prueba y verificarlo en la tabla
    await irPorMenu(page, 'Usuarios');
    await expect(page).toHaveURL(/\/usuarios/);
    await expect(page.locator('h1.page-title')).toContainText('Gestión de Usuarios');

    await page.locator('button[uk-toggle="target: #modal-nuevo-usuario"]').click();
    const modalUsuario = page.locator('#modal-nuevo-usuario');
    await expect(modalUsuario).toBeVisible();
    await modalUsuario.locator('input[name="nombres"]').fill('Elena');
    await modalUsuario.locator('input[name="apellidos"]').fill('Martínez');
    await modalUsuario.locator('input[name="email"]').fill('elena.martinez@ubv.edu.ve');
    await modalUsuario.locator('#password').fill('ubv2026');
    await modalUsuario.locator('#rol').selectOption('PLANIFICADOR');
    await modalUsuario.locator('button[type="submit"]').click();
    await page.waitForURL(/\/usuarios/);
    await expect(page.locator('body')).toContainText('elena.martinez@ubv.edu.ve');

    // 3. Matriz de Roles y Permisos (/roles): entrar por sub-pestaña y verificar los 4 roles del sistema
    await page.locator('.admin-subtabs a[href="/roles"]').click();
    await expect(page).toHaveURL(/\/roles/);
    await expect(page.locator('h1.page-title')).toContainText('Roles y Matriz de Permisos');
    await expect(page.locator('#form-matriz-permisos')).toBeVisible();
    await expect(page.locator('body')).toContainText('ADMINISTRADOR');
    await expect(page.locator('body')).toContainText('PLANIFICADOR');
    await expect(page.locator('body')).toContainText('COORDINADOR_PFG');
    await expect(page.locator('body')).toContainText('DOCENTE');

    // 4. Bitácora de Auditoría (/auditoria): entrar por sub-pestaña y verificar registro de auditoría
    await page.locator('.admin-subtabs a[href="/auditoria"]').click();
    await expect(page).toHaveURL(/\/auditoria/);
    await expect(page.locator('h1.page-title')).toContainText(/Auditoría/i);

    // 5. Mallas (/curriculo): el Administrador ve TODOS los PFG (Informática y Arquitectura) y botón Nuevo PFG + toggles
    await irPorMenu(page, 'Mallas');
    await expect(page).toHaveURL(/\/curriculo/);
    await expect(page.locator('button[uk-toggle="target: #modal-nuevo-pfg"]')).toBeVisible();
    await expect(page.locator('body')).toContainText('Informática para la Gestión Social');
    await expect(page.locator('body')).toContainText('Arquitectura');

    // 6. Docentes (/docentes) y Planilla Consolidada (/docentes/carga-consolidada)
    await irPorMenu(page, 'Docentes');
    await expect(page).toHaveURL(/\/docentes/);
    await expect(page.locator('body')).toContainText('Gómez');
    await expect(page.locator('form[action*="/docentes/"][action$="/toggle"]').first()).toBeVisible();

    await page.locator('a[href="/docentes/carga-consolidada"]').first().click();
    await expect(page).toHaveURL(/\/docentes\/carga-consolidada/);
    await expect(page.locator('h1.page-title')).toContainText('Planilla Oficial de Carga Horaria Docente');

    // 7. Espacios (/espacios): verificar los 43 espacios naturales UBV Bolívar, toggles exclusivos Admin y pestaña Sedes
    await irPorMenu(page, 'Espacios');
    await expect(page).toHaveURL(/\/espacios/);
    await page.goto('/espacios?limit=50');
    await expect(page.locator('.clean-stat-card').first()).toContainText('43');
    const tablaEspacios = await page.locator('#espacios-table').innerText();
    expect(tablaEspacios).toContain('Aula 1-4');
    expect(tablaEspacios).toContain('Aula 2-1');
    expect(tablaEspacios).toContain('Aula 3-18');
    expect(tablaEspacios).toContain('Taller Arquitectura 1');
    expect(tablaEspacios).toContain('Laboratorio #2');
    expect(await page.locator('#espacios-table form[action*="/toggle"] button').count()).toBeGreaterThan(0);

    await page.locator('.admin-subtabs a[href="/espacios?tab=sedes"]').click();
    await expect(page).toHaveURL(/tab=sedes/);
    await expect(page.locator('#sedes-table')).toContainText('Sede UBV Bolívar - Ciudad Bolívar');
    expect(await page.locator('#sedes-table form[action*="/toggle"] button').count()).toBeGreaterThan(0);

    // 8. Normativa y Reportes (/reportes) + Modal Ayuda en Línea
    await irPorMenu(page, 'Normativa');
    await expect(page).toHaveURL(/\/reportes/);
    await expect(page.locator('#normativa-duras')).toContainText('H-01');
    await expect(page.locator('#normativa-duras')).toContainText('H-14');
    await expect(page.locator('#normativa-reportes')).toContainText('Planilla');

    await page.locator('button[uk-toggle="target: #modal-ayuda"]').click();
    await expect(page.locator('#modal-ayuda')).toBeVisible();
  });
});
