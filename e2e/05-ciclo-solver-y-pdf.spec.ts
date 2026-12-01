import { test, expect } from '@playwright/test';
import { CREDENCIALES, iniciarSesion, irPorMenu, mostrarPaso } from './helpers';

test.describe('Flujo Completo 5: Optimización Solver, Publicación y Descarga Oficial PDF UBV (docs/FLUJO_POR_ROLES.md)', () => {
  test('Socioacadémico ejecuta Solver CP-SAT, valida Piso 1 y 3 días acordados, aplica en BD, consulta perspectiva por Cohorte KV BO-RC 01 A-M, descarga PDF oficial con logo UBV y publica el período (cerrando edición al Coordinador)', async ({
    page,
  }) => {
    await iniciarSesion(page, CREDENCIALES.planificador);

    // 1. Entrar a Horarios desde el menú superior
    await irPorMenu(page, 'Horarios');
    await expect(page.locator('button[onclick="abrirModalSolver()"]')).toBeVisible();

    // 2. Abrir Motor Solver y verificar diagnóstico de la sección creada por el Coordinador
    await page.locator('button[onclick="abrirModalSolver()"]').click();
    await expect(page.locator('#modal-solver')).toBeVisible();
    await expect(page.locator('#solver-metric-secciones')).toHaveText('1');

    // 3. Ejecutar Motor CP-SAT
    await mostrarPaso(page, 'Socioacadémico: ejecuta Motor Solver CP-SAT sobre secciones vacantes');
    await page.locator('#btn-ejecutar-solver').click();
    await expect(page.locator('#solver-step-results')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#solver-badge-status')).toContainText(/ÓPTIMO|FACTIBLE/i);
    await mostrarPaso(page, 'Propuesta CP-SAT generada: Piso 1 (Salud) + 3 días acordados respetados');

    // 4. Verificar cumplimiento estricto de H-ACCESIBILIDAD-PISO (Piso 1) y H-DIAS-DISPONIBILIDAD (L, Mi, V)
    const filasPropuesta = page.locator('#solver-tabla-body tr');
    expect(await filasPropuesta.count()).toBe(2);
    for (let i = 0; i < (await filasPropuesta.count()); i++) {
      const textoFila = await filasPropuesta.nth(i).innerText();
      expect(textoFila).toContain('Algorítmica y Programación');
      expect(textoFila).toContain('Carlos Gómez');
      expect(textoFila).toMatch(/AULA-1-(4|5|7|8|11|12|13)/);
      expect(textoFila).toMatch(/LUNES|MIERCOLES|VIERNES/);
    }

    // 5. Confirmar y aplicar propuesta en base de datos
    await page.locator('#btn-aplicar-solver').click();
    await expect(page.locator('#solver-step-success')).toBeVisible();
    await page.reload();

    // 6. Cambiar a perspectiva "Por Sección (Cohorte)" para ver KV BO-RC 01 A-M
    await page.locator('a', { hasText: 'Por Sección (Cohorte)' }).click();
    await expect(page).toHaveURL(/tipo=GRUPO/);
    await expect(page.locator('body')).toContainText(/KV[- ]BO-RC[- ]01[- ]A-M/i);
    expect(await page.locator('.horario-grid-table .horario-card-badge').count()).toBe(2);
    await mostrarPaso(page, 'Horario final de Cohorte KV BO-RC 01 A-M — Descargando PDF Oficial UBV');

    // 7. Verificar datos oficiales del PDF (logo UBV en base64, encabezado Eje Kerepakupai Vena, 6 filas de 40 min 8:00-12:00) y descargar PDF real
    const datosPdf = await page.evaluate(() => {
      const f = typeof FORMATO_OFICIAL_DATA !== 'undefined' ? (FORMATO_OFICIAL_DATA as any) : null;
      return {
        tieneLogo: Boolean(f?.logoDataUri?.startsWith('data:image/png;base64,')),
        universidad: f?.encabezado?.universidad,
        eje: f?.encabezado?.ejeGeopolitico,
        codigoDerecho: f?.encabezado?.codigoDerecho,
        filas40Min: f?.filas?.map((fila: any) => fila.hora.etiquetaRango),
      };
    });

    expect(datosPdf.tieneLogo).toBe(true);
    expect(datosPdf.universidad).toBe('UNIVERSIDAD BOLIVARIANA DE VENEZUELA');
    expect(datosPdf.eje).toBe('EJE GEOPOLÍTICO REGIONAL SALTO KEREPAKUPAIVENA');
    expect(datosPdf.codigoDerecho).toMatch(/KV[- ]BO-RC[- ]01[- ]A-M/i);
    expect(datosPdf.filas40Min).toEqual([
      '8:00 - 8:40',
      '8:40 - 9:20',
      '9:20 - 10:00',
      '10:00 - 10:40',
      '10:40 - 11:20',
      '11:20 - 12:00',
    ]);

    const downloadPromise = page.waitForEvent('download');
    await page.locator('button[onclick="exportarHorarioPDF()"]').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^Horario_2026-II_GRUPO_.*\.pdf$/);

    // 8. Publicar / Activar el período 2026-II (cierra la ventana de oferta para Coordinadores)
    await irPorMenu(page, 'Períodos');
    const formActivo = page.locator(
      'form[action*="/periodos/"][action$="/estado"]:has(input[name="estado"][value="ACTIVO"])'
    );
    await formActivo.evaluate((form: HTMLFormElement) => form.submit());
    await page.waitForURL(/\/periodos/);
    await expect(page.locator('#periodos-table')).toContainText('ACTIVO');

    // 9. Verificar que al entrar nuevamente como Coordinador, la ventana de oferta ya está cerrada (sin botones de crear)
    await iniciarSesion(page, CREDENCIALES.coordinador);
    await irPorMenu(page, 'Períodos');
    await page.locator('#periodos-table a[href*="/secciones"]').first().click();
    await expect(page.locator('body')).toContainText('Período Publicado');
    await expect(page.locator('button[uk-toggle="target: #modal-nueva-seccion"]')).toHaveCount(0);
    await expect(page.locator('button[uk-toggle="target: #modal-nuevo-grupo"]')).toHaveCount(0);

    // 10. Verificar que el Docente ya ve sus 2 bloques programados en /horarios
    await iniciarSesion(page, CREDENCIALES.docente);
    await irPorMenu(page, 'Horarios');
    expect(await page.locator('.horario-grid-table .horario-card-badge').count()).toBe(2);
  });
});
