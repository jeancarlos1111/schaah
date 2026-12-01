# Guía de Comandos y Suites de Pruebas Automatizadas (SAHAD UBV)

**Sistema Automatizado para la Asignación de Horarios Académicos (SAHAD)**  
**Universidad Bolivariana de Venezuela (UBV) — Eje Geopolítico Regional Salto Kerepakupai Vena (Sede Bolívar)**

---

## 1. Comandos de Pruebas Automatizadas (Playwright E2E y Vitest)

| Comando | Qué hace | Base de Datos que utiliza |
| :--- | :--- | :--- |
| `pnpm test:e2e` | Ejecuta en navegador real (Chromium) los **5 flujos E2E por rol** (`e2e/*.spec.ts`), grabando **video HD (`.webm`)**, capturas y trazas de cada paso. Levanta automáticamente un servidor Express aislado en el puerto `3942`. | `prisma/e2e.db` *(aislada; no toca `dev.db`)* |
| `pnpm test:e2e:ui` | Abre la **interfaz visual interactiva de Playwright** para ejecutar paso a paso cada flujo por rol, inspeccionar el DOM en vivo y ver la línea de tiempo. | `prisma/e2e.db` |
| `npx playwright show-report` | Abre en el navegador el **reporte HTML interactivo** (`playwright-report/index.html`) con los videos `.webm`, capturas de pantalla y trazas de la última corrida E2E. | No requiere BD |
| `pnpm test` | Ejecuta toda la suite de **Vitest** (43 archivos / 451 pruebas unitarias, de dominio, controladores y aceptación BDD) excluyendo la carpeta `e2e/`. | Bases SQLite temporales en `/tmp` |
| `pnpm test:acceptance` | Ejecuta únicamente las pruebas de aceptación BDD Gherkin/Cucumber (`tests/acceptance/*.steps.test.ts`). | Bases SQLite temporales en `/tmp` |
| `pnpm test:watch` | Ejecuta Vitest en modo observador continuo durante el desarrollo. | Bases SQLite temporales en `/tmp` |

---

## 2. Qué Hace Cada Archivo de la Suite Playwright E2E (`e2e/`)

```mermaid
flowchart LR
    S["e2e/start-e2e-server.ts<br/>Arranca servidor puerto 3942"] --> G["e2e/global-setup.ts<br/>Crea prisma/e2e.db limpia y siembra:<br/>• 43 espacios Sede UBV Bolívar<br/>• PFG-INFO y ARQ<br/>• Período 2026-II y 4 usuarios"]
    G --> T1["01-administrador.spec.ts"]
    T1 --> T2["02-planificador.spec.ts"]
    T2 --> T3["03-coordinador-pfg.spec.ts"]
    T3 --> T4["04-docente.spec.ts"]
    T4 --> T5["05-ciclo-solver-y-pdf.spec.ts"]
```

### 2.1. Preparación y Arranque Automático
* **[`playwright.config.ts`](../playwright.config.ts)**:
  - Configura ejecución secuencial (`workers: 1`) sobre Chromium (`1280x720`), grabación permanente de video (`video: 'on'`), capturas (`screenshot: 'on'`) y trazas (`trace: 'on'`).
  - Levanta automáticamente el servidor de pruebas mediante `webServer`.
* **[`e2e/start-e2e-server.ts`](../e2e/start-e2e-server.ts)** y **[`e2e/global-setup.ts`](../e2e/global-setup.ts)**:
  - Elimina cualquier `prisma/e2e.db` anterior, aplica el esquema real con `prisma db push` y siembra:
    - **Sede UBV Bolívar (`SEDE_BOLIVAR_ANGOSTURA`)** con sus **43 espacios naturales oficiales**: 7 aulas en Piso 1 (`Aula 1-4`..`1-13`), 17 aulas en Piso 2 (`Aula 2-1`..`2-18`), 14 aulas en Piso 3 (`Aula 3-18`..`3-36`), 2 talleres de Arquitectura (`Taller Arquitectura 1` y `2`) y 3 laboratorios de Informática (`Laboratorio #2`, `#11`, `#12`).
    - Dos programas de formación: `PFG-INFO` (vinculado al Coordinador) y `ARQ` (ajeno, para comprobar bloqueos `403`).
    - Período académico `2026-II` en estado inicial `BORRADOR`.
    - Ficha docente de `Carlos Gómez` (`TIEMPO_COMPLETO`) y las 4 cuentas oficiales por rol.
* **[`e2e/helpers.ts`](../e2e/helpers.ts)**:
  - Contiene las credenciales semilla por rol, la función `iniciarSesion()` (que llena y envía el formulario real `/login`) y `obtenerOpcionesMenu()` (que extrae los enlaces visibles en la barra de navegación `.header-nav`).

---

### 2.2. Las 5 Suites E2E por Rol y Video Generado

1. **[`e2e/01-administrador.spec.ts`](../e2e/01-administrador.spec.ts)** — *Rol `ADMINISTRADOR` (`admin@ubv.edu.ve`)*
   - **Qué prueba**:
     - Inicia sesión y comprueba que la barra de menú muestre exactamente las **9 opciones**: `Tablero`, `Usuarios`, `Auditoría`, `Mallas`, `Docentes`, `Espacios`, `Períodos`, `Horarios`, `Normativa`.
     - Entra a `/usuarios` y `/auditoria` (módulos exclusivos del Administrador).
     - Entra a `/espacios`, verifica que estén cargados los **43 espacios naturales de la Sede UBV Bolívar** (`Aula 1-4`, `Aula 2-1`, `Aula 3-18`, `Taller Arquitectura 1`, `Laboratorio #2`) y que estén visibles los botones exclusivos de **Activar/Desactivar (`toggle`)**.
   - **Video grabado**: `test-results/01-administrador-.../video.webm`

2. **[`e2e/02-planificador.spec.ts`](../e2e/02-planificador.spec.ts)** — *Rol `PLANIFICADOR` / Socioacadémico (`planificador@ubv.edu.ve`)*
   - **Qué prueba**:
     - Inicia sesión y comprueba sus **7 opciones de menú** (sin `Usuarios` ni `Auditoría`).
     - Verifica que intentar acceder por URL a `/usuarios` o `/auditoria` devuelva **HTTP `403`**.
     - Verifica que en `/espacios` pueda crear y editar aulas, pero no tenga botones de `toggle`.
     - Entra a `/periodos` y **habilita la ventana de oferta académica** cambiando el período `2026-II` de `BORRADOR` a `PLANIFICACION` para que los Coordinadores de PFG puedan registrar su oferta.
   - **Video grabado**: `test-results/02-planificador-.../video.webm`

3. **[`e2e/03-coordinador-pfg.spec.ts`](../e2e/03-coordinador-pfg.spec.ts)** — *Rol `COORDINADOR_PFG` (`coord.informatica@ubv.edu.ve`)*
   - **Qué prueba**:
     - Inicia sesión y comprueba sus **7 opciones de menú**.
     - Verifica que `/espacios` esté en modo **Solo lectura**.
     - Verifica en `/curriculo` el alcance por programa (`UsuarioPrograma`): solo ve `Informática para la Gestión Social` (`PFG-INFO`) y no ve unidades de `Arquitectura` (`ARQ`).
     - **Simula la carga de acuerdos tras la reunión interna del PFG**:
       - En `/docentes`: edita al profesor `Carlos Gómez` asignándole restricción de salud **`pisoMaximo = 1` (Piso 1)** con motivo `"SALUD - No subir más del 1er piso"` y marca sus **3 días acordados** (`LUNES`, `MIERCOLES`, `VIERNES`).
       - En `/periodos/:id/secciones` (con la ventana ya habilitada por Socioacadémico): abre el modal de nueva asignación, selecciona `PFG-INFO` y la unidad `INFO-101 (Algorítmica y Programación)`, comprueba que el sistema cargue **por defecto las horas de la UC (`4h / semana`, `2 Bloques de 90 min`)** y asigna al profesor `Carlos Gómez`.
       - En `/docentes/:id/disponibilidad`: marca la disponibilidad matutina del docente ingresando el **motivo obligatorio auditado** y verifica que quede registrado en el historial con el rol `Coordinador de PFG`.
       - En `/horarios`: verifica que el Coordinador vea la matriz en **modo solo lectura** (sin botón del Solver) pero con opción de descargar el PDF.
   - **Video grabado**: `test-results/03-coordinador-pfg-.../video.webm`

4. **[`e2e/04-docente.spec.ts`](../e2e/04-docente.spec.ts)** — *Rol `DOCENTE` (`carlos.gomez@ubv.edu.ve`)*
   - **Qué prueba**:
     - Inicia sesión y comprueba que su menú solo tenga **4 opciones**: `Tablero`, `Mi Disponibilidad`, `Horarios`, `Normativa`.
     - Comprueba que `/usuarios`, `/auditoria`, `/docentes`, `/espacios` y `/curriculo` respondan **HTTP `403`**.
     - Comprueba que `/periodos` redirija automáticamente al docente hacia su propio horario (`/periodos/:id/horarios?tipo=DOCENTE&id=...`).
     - En `/mi-disponibilidad`: verifica que no pida motivo de tercero, modifica un bloque de su disponibilidad, guarda y comprueba su registro en el historial auditable.
     - En `/horarios`: verifica que solo pueda ver su propio horario (sin selectores de otros docentes ni pestañas de Aula o Cohorte).
   - **Video grabado**: `test-results/04-docente-.../video.webm`

5. **[`e2e/05-ciclo-solver-y-pdf.spec.ts`](../e2e/05-ciclo-solver-y-pdf.spec.ts)** — *Ejecución del Motor Solver CP-SAT y Descarga del PDF Oficial UBV Bolívar*
   - **Qué prueba**:
     - Inicia sesión como Socioacadémico (`planificador@ubv.edu.ve`) y abre `/horarios`.
     - Abre el modal del **Motor Solver**, verifica que detecte la sección vacante creada por el Coordinador y ejecuta **Google OR-Tools CP-SAT**.
     - Comprueba que los 2 bloques propuestos para `Carlos Gómez` cumplan estrictamente:
       - **Regla `H-ACCESIBILIDAD-PISO`**: asignado en un aula del **1er Piso (`AULA-1-4`..`1-13`)**, nunca en Piso 2 ni Piso 3.
       - **Regla `H-DIAS-DISPONIBILIDAD`**: asignado únicamente dentro de sus 3 días acordados (`LUNES`, `MIERCOLES` o `VIERNES`).
     - Confirma y aplica la propuesta en base de datos y verifica las tarjetas en la matriz semanal.
     - Verifica que `FORMATO_OFICIAL_DATA` contenga el **logo oficial de la UBV (`logo-ubv.png`) en base64**, el membrete del Eje Geopolítico Regional Salto Kerepakupai Vena y las **6 filas de 40 minutos (`8:00 - 8:40` a `11:20 - 12:00`)**, y dispara la descarga real del archivo `.pdf`.
   - **Video grabado**: `test-results/05-ciclo-solver-y-pdf-.../video.webm`

---

## 3. Comandos Generales de Desarrollo, Base de Datos y Semilleros (`package.json`)

| Comando | Descripción |
| :--- | :--- |
| `pnpm dev` | Inicia el servidor Express en modo desarrollo con recarga en vivo (`tsx watch src/server.ts`) en `http://localhost:3000`. |
| `pnpm build` | Compila el código TypeScript (`src/`) a JavaScript en la carpeta `dist/`. |
| `pnpm start` | Ejecuta el servidor compilado en producción (`node dist/server.js`). |
| `pnpm prisma:push` | Sincroniza el esquema `prisma/schema.prisma` contra la base SQLite de trabajo (`prisma/dev.db`). |
| `pnpm prisma:studio` | Abre el visor web Prisma Studio para explorar o editar tablas de `prisma/dev.db`. |
| `pnpm seed` | Siembra en `prisma/dev.db` el catálogo RBAC de permisos, los 4 roles base y los 4 usuarios iniciales (`admin`, `planificador`, `coord.informatica`, `carlos.gomez`). |
| `pnpm seed:espacios` | Siembra las sedes/aldeas del Estado Bolívar y los **43 espacios naturales oficiales de la Sede UBV Bolívar** (`src/scripts/seedEspacios.ts`), purgando aulas de prueba antiguas sin horarios. |
| `pnpm seed:oferta` | Siembra los Centros de Estudio UBV y el período académico `2026-II` en estado `BORRADOR`. |
| `pnpm oferta:importar` | Importa por consola el archivo Excel `CONSOLIDADO_OFERTA_DE_CARGA_HORARIA_2026_2_...xlsx` al período `2026-II`. |
| `pnpm db:respaldo` | Crea una copia de seguridad consistente (`VACUUM INTO`) de `prisma/dev.db` en la carpeta `backups/`. |
| `pnpm manual:demo` | Crea la base aislada `prisma/demo-manual.db` con disponibilidad y aulas completas para demostración. |
| `pnpm manual:capturas` | Genera automáticamente las capturas de pantalla PNG del Manual de Usuario (`docs/img/manual/`). |
