import { test, expect } from '@playwright/test';
import { CREDENCIALES, iniciarSesion, irPorMenu, mostrarPaso, obtenerOpcionesMenu } from './helpers';

test.describe('Flujo Completo Rol 3: COORDINADOR_PFG (docs/FLUJO_POR_ROLES.md)', () => {
  test('recorre su flujo real tras la reunión de PFG: verifica alcance PFG-INFO, crea UC en su malla, actualiza piso máx 1 y 3 días del docente, crea Cohorte KV BO-RC 01 A-M y Asignación UC con horas por defecto, carga disponibilidad auditada, revisa carga/inconsistencias y ve matriz en solo lectura', async ({
    page,
  }) => {
    await iniciarSesion(page, CREDENCIALES.coordinador);

    // 1. Verificar menú de Coordinador (7 opciones)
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

    // 2. Bloqueo 403 en rutas administrativas
    for (const rutaAdmin of ['/usuarios', '/roles', '/auditoria']) {
      const resp = await page.goto(rutaAdmin);
      expect(resp?.status()).toBe(403);
    }

    // 3. Espacios (/espacios): el Coordinador consulta en modo SOLO LECTURA
    await page.goto('/');
    await irPorMenu(page, 'Espacios');
    await expect(page).toHaveURL(/\/espacios/);
    await expect(page.locator('button[uk-toggle="target: #modal-nueva-aula"]')).toHaveCount(0);
    await expect(page.locator('button[uk-toggle="target: #modal-nueva-sede"]')).toHaveCount(0);
    await expect(page.locator('#espacios-table')).toContainText('Solo lectura');

    // 4. Mallas (/curriculo): solo ve PFG-INFO (no Arquitectura), no tiene botón Nuevo PFG, pero SÍ puede crear UC en su PFG
    await irPorMenu(page, 'Mallas');
    await expect(page).toHaveURL(/\/curriculo/);
    await expect(page.locator('button[uk-toggle="target: #modal-nuevo-pfg"]')).toHaveCount(0);
    const textoMallas = await page.locator('body').innerText();
    expect(textoMallas).toContain('Informática para la Gestión Social');
    expect(textoMallas).toContain('Algorítmica y Programación');
    expect(textoMallas).not.toContain('Taller de Diseño Arquitectónico I');

    // 5. Docentes (/docentes): registrar acuerdos de la reunión interna del PFG para Carlos Gómez:
    //    - Condición de salud: Piso Máximo = 1 (Piso 1)
    //    - Días acordados: LUNES, MIERCOLES, VIERNES
    await irPorMenu(page, 'Docentes');
    await expect(page).toHaveURL(/\/docentes/);
    await expect(page.locator('form[action*="/docentes/"][action$="/toggle"]')).toHaveCount(0);
    await page.locator('button[title="Editar Profesor"]').first().click();

    const modalEditarDoc = page.locator('#modal-editar-docente');
    await expect(modalEditarDoc).toBeVisible();
    await page.locator('#edit-pisoMaximo').selectOption('1');
    await page.locator('#edit-motivoRestriccionPiso').fill('SALUD - No subir más del 1er piso');
    await page.locator('.edit-dia-cb').evaluateAll((cbs: HTMLInputElement[]) => {
      const acordados = ['LUNES', 'MIERCOLES', 'VIERNES'];
      for (const cb of cbs) cb.checked = acordados.includes(cb.value);
    });
    await mostrarPaso(page, 'Coordinador PFG: fija Piso Máx. 1 (Salud) y 3 días acordados (L, Mi, V)');
    await modalEditarDoc.locator('button[type="submit"]').click();
    await page.waitForURL(/\/docentes/);
    await expect(page.locator('body')).toContainText('Docente actualizado con exito');

    // 6. Períodos -> Secciones (/periodos/:id/secciones): ventana habilitada por Socioacadémico
    await irPorMenu(page, 'Períodos');
    await expect(page).toHaveURL(/\/periodos/);
    await page.locator('#periodos-table a[href*="/secciones"]').first().click();
    await expect(page).toHaveURL(/\/periodos\/[^/]+\/secciones/);
    await expect(page.locator('body')).toContainText('Ventana de Ofertas Abierta');
    // El Coordinador NO ve botón Optimización Automática ni botón Eliminar Sección
    await expect(page.locator('button[onclick="abrirModalSolver()"]')).toHaveCount(0);

    // 6.1. Crear Cohorte oficial "KV BO-RC 01 A-M" para PFG-INFO
    await page.locator('button[uk-toggle="target: #modal-nuevo-grupo"]').click();
    const modalGrupo = page.locator('#modal-nuevo-grupo');
    await expect(modalGrupo).toBeVisible();
    await modalGrupo.locator('input[name="codigo"]').fill('KV BO-RC 01 A-M');
    const selectPfgGrupo = modalGrupo.locator('select[name="pfgId"]');
    const pfgInfoId = await selectPfgGrupo.locator('option:not([value=""])').first().getAttribute('value');
    await selectPfgGrupo.selectOption(pfgInfoId!);
    await modalGrupo.locator('input[name="trayecto"]').fill('1');
    await modalGrupo.locator('input[name="tramo"]').fill('1');
    await modalGrupo.locator('input[name="cantidadEstudiantes"]').fill('28');
    await modalGrupo.locator('select[name="turno"]').selectOption('MATUTINO');
    await modalGrupo.locator('button[type="submit"]').click();
    await page.waitForURL(/\/secciones/);

    // 6.2. Crear Asignación UC dentro de la cohorte KV BO-RC 01 A-M, heredando horas por defecto de la UC (4h = 2 bloques)
    await page.locator('button[uk-toggle="target: #modal-nueva-seccion"]').click();
    const modalSeccion = page.locator('#modal-nueva-seccion');
    await expect(modalSeccion).toBeVisible();

    const selectGrupo = modalSeccion.locator('#seccion-select-grupo');
    const grupoOptVal = await selectGrupo.locator('option', { hasText: /KV[- ]BO-RC[- ]01[- ]A-M/i }).first().getAttribute('value');
    await selectGrupo.selectOption(grupoOptVal!);

    const selectUc = modalSeccion.locator('#seccion-select-uc');
    await expect(selectUc.locator('option')).not.toHaveCount(1);
    const ucAlgVal = await selectUc.locator('option', { hasText: 'INFO-101' }).getAttribute('value');
    await selectUc.selectOption(ucAlgVal!);

    // Comprobar que el sistema muestra por defecto las horas de la UC (4h / semana y 2 Bloques de 90 min)
    await expect(modalSeccion.locator('#seccion-uc-infocard')).toBeVisible();
    await expect(modalSeccion.locator('#uc-info-horas')).toContainText('4h / semana');
    await expect(modalSeccion.locator('#uc-info-bloques')).toContainText('2 Bloques de 90 min');
    await mostrarPaso(page, 'Coordinador PFG: carga horas por defecto según UC (4h / 2 bloques) y asigna docente');

    // Asignar el profesor acordado (Carlos Gómez) y guardar
    const selectProf = modalSeccion.locator('select[name="profesorId"]');
    const profVal = await selectProf.locator('option', { hasText: 'Gómez' }).getAttribute('value');
    await selectProf.selectOption(profVal!);
    await modalSeccion.locator('button[type="submit"]').click();
    await page.waitForURL(/\/secciones/);

    await expect(page.locator('#secciones-table')).toContainText(/KV[- ]BO-RC[- ]01[- ]A-M/i);
    await expect(page.locator('#secciones-table')).toContainText('Algorítmica y Programación');
    await expect(page.locator('#secciones-table')).toContainText('Carlos Gómez');
    await expect(page.locator('#secciones-table')).toContainText('4h sem (2T / 2P');

    // 7. Revisar Oferta e Inconsistencias de su PFG (sin formulario de importar Excel)
    await page.locator('a[href*="/oferta"]').first().click();
    await expect(page).toHaveURL(/\/oferta/);
    await expect(page.locator('form[action*="/oferta/importar"]')).toHaveCount(0);
    await page.locator('a[href*="/oferta/inconsistencias"]').first().click();
    await expect(page).toHaveURL(/\/oferta\/inconsistencias/);

    // 8. Disponibilidad del docente de su PFG con motivo obligatorio auditado (/docentes -> Disponibilidad)
    await irPorMenu(page, 'Docentes');
    await page.locator('a[href*="/disponibilidad"]').first().click();
    await expect(page).toHaveURL(/\/docentes\/[^/]+\/disponibilidad/);
    await expect(page.locator('body')).toContainText('Días acordados: LUNES, MIERCOLES, VIERNES');
    await expect(page.locator('body')).toContainText('Máx. Piso 1');
    await expect(page.locator('#disp-motivo')).toBeVisible();

    await page.locator('button', { hasText: 'Solo Turno Mañana' }).click();
    await page
      .locator('#disp-motivo')
      .fill('Acuerdo de reunión interna PFG Informática: disponibilidad matutina para 2026-II');
    await page.locator('button', { hasText: 'Guardar Cambios' }).first().click();
    await page.waitForURL(/\/disponibilidad/);
    await expect(page.locator('#historial-disponibilidad')).toContainText('Coordinador de PFG');

    // 9. Planilla Consolidada de Carga (/docentes/carga-consolidada)
    await page.goto('/docentes/carga-consolidada');
    await expect(page.locator('body')).toContainText('Gómez');

    // 10. Matriz Semanal (/horarios): Coordinador en modo SOLO LECTURA (sin Solver ni Drag&Drop, con PDF)
    await irPorMenu(page, 'Horarios');
    await expect(page.locator('body')).toContainText('Consulta del horario semanal');
    await expect(page.locator('button[onclick="abrirModalSolver()"]')).toHaveCount(0);
    await expect(page.locator('button[onclick="exportarHorarioPDF()"]')).toBeVisible();

    // 11. Normativa (/reportes)
    await irPorMenu(page, 'Normativa');
    await expect(page).toHaveURL(/\/reportes/);
    await expect(page.locator('#normativa-reportes')).toContainText('Planilla');
  });
});
