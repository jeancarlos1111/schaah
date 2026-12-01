# Mapa Exhaustivo de Pantallas, Flujos y Acciones por Rol — SAHAD UBV

**Sistema Automatizado para la Asignación de Horarios Académicos (SAHAD)**  
**Universidad Bolivariana de Venezuela (UBV) — Eje Geopolítico Regional Salto Kerepakupai Vena (Sede Bolívar)**

Este documento inventaría **todas las pantallas, subpantallas, modales, botones y rutas reales del sistema** (19 vistas activas + 13 módulos de rutas) indicando exactamente:
1. **Quién entra** (y qué ocurre si un rol sin permiso intenta acceder por URL).
2. **Qué se ve y qué ocurre allí** (tablas, formularios, validaciones de negocio, auditoría y efectos en base de datos).
3. **Qué botón o acción puede ejecutar cada rol** (`ADMINISTRADOR`, `PLANIFICADOR` / Socioacadémico, `COORDINADOR_PFG`, `DOCENTE`).

> **Nota de compatibilidad**: `DIRECTOR_ACADEMICO` es un alias técnico de `PLANIFICADOR`; tiene exactamente los mismos permisos y pantallas.

---

## 1. Flujo Institucional Completo de Punta a Punta

```mermaid
flowchart TD
    P0["0. Autenticación (/login)<br/>Todos los roles"] --> P1["1. Configuración Inicial<br/>ADMINISTRADOR: /usuarios, /roles, /auditoria<br/>ADMIN + PLANIFICADOR: /espacios (43 recintos UBV Bolívar) y /curriculo (PFG y UC)"]
    P1 --> P2["2. Apertura del Período y Ventana de Oferta<br/>PLANIFICADOR (Socioacadémico) / ADMIN en /periodos<br/>• Crea período (ej. 2026-II) o importa Excel en /periodos/:id/oferta<br/>• Cambia fase a REGISTRO_OFERTAS o PLANIFICACION (verifica prerrequisitos)"]
    P2 --> P3["3. Reunión Interna del PFG y Carga de Acuerdos<br/>COORDINADOR_PFG (solo sobre sus programas asignados)<br/>• /curriculo: ajusta horas HT/HP y tipo de espacio de sus UC<br/>• /docentes: registra pisoMaximo por salud y los 3 días acordados<br/>• /periodos/:id/secciones: crea cohortes, secciones (horas por defecto UC) y asigna docentes<br/>• /docentes/:id/disponibilidad: carga disponibilidad con motivo auditado"]
    P3 --> P4["4. Autogestión Docente<br/>DOCENTE en /mi-disponibilidad<br/>• Ajusta sus franjas horarias y prioridades P1..P3 sin requerir motivo<br/>• Revisa historial auditado de cambios"]
    P4 --> P5["5. Revisión de Inconsistencias y Carga<br/>ADMIN / PLANIFICADOR / COORDINADOR_PFG<br/>• /periodos/:id/oferta/inconsistencias: sobrecargas H-04, déficits H-05, vacantes, códigos provisionales<br/>• /docentes/carga-consolidada: planilla oficial UBV por dedicación"]
    P5 --> P6["6. Generación Automática y Ajuste Fino de Horarios<br/>PLANIFICADOR (Socioacadémico) / ADMIN en /periodos/:id/horarios<br/>• Ejecuta Motor Solver (CP-SAT / Genético) respetando H-01..H-14, piso y 3 días<br/>• Ajusta manualmente vía Drag & Drop con validación en tiempo real y justificación"]
    P6 --> P7["7. Publicación y Descarga Oficial<br/>PLANIFICADOR / ADMIN cambia período a ACTIVO / PUBLICADA<br/>TODOS LOS ROLES descargan Horario Oficial PDF (logo UBV, 40 min 8:00-12:00) y consultan /reportes"]
```

---

## 2. Barra de Menú Superior y Controles Globales (`layouts/main.ejs`)

| Elemento en Cabecera | Ruta | `ADMINISTRADOR` | `PLANIFICADOR` | `COORDINADOR_PFG` | `DOCENTE` |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Tablero** | `/` | ✅ Global | ✅ Global | ✅ Sus PFG | ✅ Vista docente |
| **Usuarios** | `/usuarios` | ✅ Visible | ❌ Oculto (403) | ❌ Oculto (403) | ❌ Oculto (403) |
| **Auditoría** | `/auditoria` | ✅ Visible | ❌ Oculto (403) | ❌ Oculto (403) | ❌ Oculto (403) |
| **Mallas** | `/curriculo` | ✅ Todos | ✅ Todos | ✅ Solo sus PFG | ❌ Oculto (403) |
| **Docentes** | `/docentes` | ✅ Todos | ✅ Todos | ✅ Gestión + disp. sus PFG | ❌ Oculto (403) |
| **Espacios** | `/espacios` | ✅ Total + Toggles | ✅ Crear/Editar | 👁️ Solo lectura | ❌ Oculto (403) |
| **Períodos** | `/periodos` | ✅ Total | ✅ Total | ✅ Sus PFG (ventana abierta) | ❌ Redirige a `/horarios` |
| **Mi Disponibilidad** | `/mi-disponibilidad` | *(vía `/docentes`)* | *(vía `/docentes`)* | *(vía `/docentes`)* | ✅ Visible en menú |
| **Horarios** | `/horarios` | ✅ Editor + Solver | ✅ Editor + Solver | 👁️ Solo lectura + PDF | 👁️ Solo el suyo + PDF |
| **Normativa** | `/reportes` | ✅ Todo | ✅ Todo | ✅ Sus PFG | ✅ Propios |
| **Ayuda en Línea (?)** | Modal → `/ayuda/*` | ✅ Manual Usuario/Técnico | ✅ Manual Usuario/Técnico | ✅ Manual Usuario/Técnico | ✅ Manual Usuario/Técnico |
| **Tema Claro / Oscuro** | LocalStorage | ✅ | ✅ | ✅ | ✅ |
| **Salir** | `/logout` | ✅ | ✅ | ✅ | ✅ |

---

## 3. Inventario Completo Pantalla por Pantalla (Qué Hay, Quién Entra y Qué Ocurre)

### 3.1. Acceso y Ayuda Pública

#### Pantalla 1: Inicio de Sesión (`/login`) — *Vista: `auth/login.ejs`*
* **Quién accede**: Público (usuarios no autenticados).
* **Qué ocurre allí**:
  - Valida correo institucional y contraseña con `bcryptjs` contra la tabla `usuarios`.
  - Si las credenciales son válidas y la cuenta está activa (`activo = true`), crea sesión HTTP (`httpOnly`, 8h), carga el alcance `UsuarioPrograma` si es `COORDINADOR_PFG` y redirige a `/`.
  - Si falla, muestra `"Credenciales inválidas"` sin revelar si el correo existe.

#### Pantalla 2: Manual de Usuario (`/ayuda/manual-usuario`) y Manual Técnico (`/ayuda/manual-tecnico`)
* **Quién accede**: Todos (accesible desde el botón `?` en la barra superior, incluso antes de iniciar sesión).
* **Qué ocurre allí**: Renderiza en HTML con índice navegable y capturas (`docs/img/manual/`) los documentos `docs/MANUAL_USUARIO.md` y `docs/MANUAL_TECNICO.md`.

---

### 3.2. Panel Principal

#### Pantalla 3: Tablero de Control Académico (`/`) — *Vista: `dashboard.ejs`*
* **Quién accede**: Todos los roles autenticados (`requireAuth`).
* **Qué ocurre allí**:
  - Toma automáticamente el período vigente más reciente no cerrado (`buscarPeriodoVigente()`).
  - Muestra 4 tarjetas Bento: **Personal Docente**, **Oferta de Secciones (% con docente)**, **Espacios Académicos** y **Cumplimiento Legal** (contador real de sobrecargas `H-04` y déficits `H-05`).
  - Muestra accesos directos a los módulos según el rol:
    - **`ADMINISTRADOR` / `PLANIFICADOR`**: ven cifras globales de todos los PFG y accesos a todos sus módulos.
    - **`COORDINADOR_PFG`**: las cifras de secciones y desviaciones (`H-04`/`H-05`) se filtran exclusivamente a sus programas (`UsuarioPrograma`).
    - **`DOCENTE`**: ve una vista simplificada orientada a dos acciones directas: **Declarar disponibilidad** (`/mi-disponibilidad`) y **Ver mi horario** (`/horarios`). No ve enlaces a Infraestructura ni Nómina Docente.

---

### 3.3. Administración y Seguridad *(Exclusivo `ADMINISTRADOR`)*

> Si `PLANIFICADOR`, `COORDINADOR_PFG` o `DOCENTE` intentan entrar por URL a `/usuarios`, `/roles` o `/auditoria`, el servidor responde **HTTP 403 Prohibido** (`pages/error.ejs`).

#### Pantalla 4: Cuentas de Usuarios (`/usuarios`) — *Vista: `usuarios/index.ejs`*
* **Quién accede**: Exclusivo **`ADMINISTRADOR`**.
* **Sub-pestañas**: `Cuentas de Usuarios` (`/usuarios`) | `Matriz de Roles y Permisos` (`/roles`) | `Bitácora de Auditoría` (`/auditoria`).
* **Acciones y qué ocurre**:
  - **Nuevo Usuario** (`POST /usuarios`): Crea cuenta con hash `bcrypt`, asigna rol, vincula ficha `Profesor` (si es `DOCENTE`) y obliga a seleccionar al menos un programa `UsuarioPrograma` si el rol es `COORDINADOR_PFG`.
  - **Editar Usuario** (`POST /usuarios/:id/editar`): Modifica nombres, apellidos, rol y programas coordinados (aplica inmediatamente en la siguiente petición del coordinador sin cerrar sesión).
  - **Restablecer Contraseña** (`POST /usuarios/:id/reset-password`): Fuerza una nueva clave cifrada.
  - **Activar / Desactivar** (`POST /usuarios/:id/toggle`): Bloquea o habilita el acceso con regla anti auto-bloqueo (el admin no puede desactivarse a sí mismo).

#### Pantalla 5: Matriz de Roles y Permisos (`/roles`) — *Vista: `roles/index.ejs`*
* **Quién accede**: Exclusivo **`ADMINISTRADOR`**.
* **Acciones y qué ocurre**:
  - **Nuevo Rol** (`POST /roles/nuevo`): Crea roles personalizados adicionales a los 4 roles protegidos del sistema.
  - **Guardar Cambios en Matriz** (`POST /roles/matriz`): Actualiza las asignaciones `rol_permisos` por módulo (`USUARIOS`, `ESPACIOS`, `DOCENTES`, `HORARIOS`, `REPORTES`).

#### Pantalla 6: Bitácora de Auditoría Global (`/auditoria`) — *Vista: `auditoria/index.ejs`*
* **Quién accede**: Exclusivo **`ADMINISTRADOR`**.
* **Qué ocurre allí**:
  - Lista paginada y filtrable (por módulo/entidad, acción, usuario o búsqueda) del historial inmutable de operaciones críticas: creación/edición de usuarios, cambios de estado de período, ajustes manuales de horario y ejecuciones del Solver.

---

### 3.4. Infraestructura Física

#### Pantalla 7: Sedes y Espacios Físicos (`/espacios`) — *Vista: `espacios/index.ejs`*
* **Quién accede**: `ADMINISTRADOR`, `PLANIFICADOR`, `COORDINADOR_PFG` (el `DOCENTE` recibe `403`).
* **Sub-pestañas**: `Aulas y Espacios Físicos` (`?tab=espacios`) | `Sedes y Aldeas Municipalizadas` (`?tab=sedes`).
* **Qué hay allí**:
  - Tarjetas Bento de total de recintos, aforo global activo, laboratorios especializados y sedes/aldeas.
  - Tabla server-side (`SahadDataTable`) con búsqueda y filtros por Sede, Tipo (`AULA_TEORICA`, `TALLER`, `LABORATORIO_INFORMATICA`, `LABORATORIO_CIENCIAS`, `AUDITORIO`, `ESPACIO_COMUNITARIO_CAMPO`) y Estado.
  - Contiene los **43 espacios naturales de Sede UBV Bolívar** (`Aula 1-4`..`1-13` en Piso 1, `Aula 2-1`..`2-18` en Piso 2, `Aula 3-18`..`3-36` en Piso 3, `Taller Arquitectura 1 y 2`, `Laboratorio #2, #11 y #12`).
* **Qué puede hacer cada rol**:
  - **`ADMINISTRADOR`**: Crear y editar sedes/aulas (`POST /espacios/aulas`, `/editar`, `/sedes/nueva`) **+ Activar / Desactivar (`toggle`)** cualquier aula o sede. Al guardar un piso (ej. `"Piso 2"`), el sistema calcula automáticamente `pisoNivel = 2` para la regla `H-ACCESIBILIDAD-PISO`.
  - **`PLANIFICADOR`**: Puede crear y editar aulas y sedes, pero **NO ve ni puede usar** los botones de Activar/Desactivar (`403` si intenta `POST /toggle`).
  - **`COORDINADOR_PFG`**: **Modo solo lectura** (los botones `Nueva Sede`, `Nuevo Espacio` y `Editar` están ocultos; la columna de acciones muestra `"Solo lectura"`).

---

### 3.5. Mallas Curriculares y Programas

#### Pantalla 8: Mallas y Unidades Curriculares (`/curriculo`) — *Vista: `curriculo/index.ejs`*
* **Quién accede**: `ADMINISTRADOR`, `PLANIFICADOR`, `COORDINADOR_PFG` (el `DOCENTE` recibe `403`).
* **Qué ocurre allí**:
  - Selector de Programa de Formación (`PFG`, `PNF`, `PFA`, `PIU`, `IDIOMAS`) y tabla server-side de sus Unidades Curriculares filtrable por Trayecto, Tramo y Tipo de Espacio.
  - Cada UC define **horas teóricas (`HT`), horas prácticas (`HP`), horas de campo comunitario (`HC`), créditos, tipo de espacio requerido, si es Proyecto Comunitario y sus prelaciones directas**. Esas horas son las que el sistema hereda **por defecto** al crear secciones en la oferta.
* **Qué puede hacer cada rol**:
  - **`ADMINISTRADOR`**: Crear, editar y **activar/desactivar (`toggle`)** tanto Programas como Unidades Curriculares de cualquier PFG.
  - **`PLANIFICADOR`**: Crear y editar Programas y Unidades Curriculares de cualquier PFG, **sin botones `toggle`**.
  - **`COORDINADOR_PFG`**:
    - Solo ve en el selector los programas que coordina (`UsuarioPrograma`).
    - **NO** puede crear ni editar Programas (`403` en `POST /curriculo/pfg`).
    - **SÍ** puede crear y editar Unidades Curriculares **únicamente dentro de sus programas** (intentar editar una UC de otro programa responde `403`), sin botón `toggle`.

---

### 3.6. Planta Docente, Condiciones de Salud, Disponibilidad y Carga

#### Pantalla 9: Nómina Docente (`/docentes`) — *Vista: `docentes/index.ejs`*
* **Quién accede**: `ADMINISTRADOR`, `PLANIFICADOR`, `COORDINADOR_PFG` (el `DOCENTE` recibe `403`).
* **Qué ocurre allí**:
  - Tabla server-side de profesores con filtros por Dedicación (`DE`, `TC`, `MT`, `TV`), Escalafón, Condición, Sede y Estado.
  - **Botón `Planilla Carga Consolidada`**: lleva a `/docentes/carga-consolidada`.
  - **Modal `Registrar Nuevo Docente` (`POST /docentes`) y `Modificar Datos del Docente` (`POST /docentes/:id/editar`)**:
    - Datos personales, profesión, estudios de 4to nivel, centro de estudio y dedicación del período vigente (calcula automáticamente topes `minHorasDocenciaDirecta` y `maxHorasDocenciaDirecta`).
    - **PFG de Adscripción**: prioridad de programa del docente.
    - **Piso Máximo Accesible (`pisoMaximo`) y Motivo (`motivoRestriccionPiso`)**: condición de salud/discapacidad/postoperatorio (ej. `Piso 1` o `Planta Baja (PB)`). Se aplica como regla dura `H-ACCESIBILIDAD-PISO` en el Solver y en asignaciones manuales.
    - **Días Hábiles Acordados (`diasDisponibles`)**: selección de exactamente 3 días acordados en reunión de PFG (regla dura `H-DIAS-DISPONIBILIDAD`).
* **Qué puede hacer cada rol**:
  - **`ADMINISTRADOR`**: Crear, editar, ver/editar disponibilidad de cualquier docente **+ Suspender/Activar (`toggle`)**.
  - **`PLANIFICADOR`**: Crear, editar y ver/editar disponibilidad de cualquier docente (sin `toggle`).
  - **`COORDINADOR_PFG`**: Crear y editar fichas docentes (para registrar los acuerdos de su reunión: piso por salud, 3 días, perfil); el botón **`Disponibilidad`** solo aparece en los docentes que tienen asignaciones en sus PFG durante el período planificado. No ve botón `toggle`.

#### Pantalla 10: Matriz de Disponibilidad Semanal (`/docentes/:id/disponibilidad` y `/mi-disponibilidad`) — *Vista: `docentes/disponibilidad.ejs`*
* **Quién accede**:
  - **`DOCENTE`**: entra por `/mi-disponibilidad` (o su propio ID); intentar abrir el ID de otro docente devuelve `403`.
  - **`COORDINADOR_PFG`**: solo puede abrir docentes con al menos una sección en sus programas durante el período seleccionado (otros docentes devuelven `403`).
  - **`ADMINISTRADOR` / `PLANIFICADOR`**: pueden abrir cualquier docente.
* **Qué ocurre allí**:
  - Muestra la ficha rápida del docente con pastillas visibles de **Adscripción PFG**, **Días acordados** y **Máx. Piso** (si tiene restricción médica).
  - Grilla interactiva de bloques (formato civil 12h AM/PM) de Lunes a Sábado con botones rápidos (*Marcar Todo*, *Solo Turno Mañana*, *Solo Turno Tarde*, *Limpiar*) y niveles de prioridad (`P1 Alta`, `P2 Media`, `P3 Baja`, `NO`). Los días fuera del acuerdo se marcan visualmente.
  - **Motivo obligatorio para terceros**:
    - Si edita el propio **`DOCENTE`**, guarda directamente sin exigir motivo.
    - Si edita **`COORDINADOR_PFG`**, **`PLANIFICADOR`** o **`ADMINISTRADOR`**, el formulario exige un **Motivo del cambio (mínimo 10 caracteres)**.
  - **Historial de cambios auditado (`auditoria_disponibilidad`)**: muestra al pie los últimos 20 cambios en transacción real (fecha en 12h, responsable, rol, franjas agregadas/quitadas y motivo).

#### Pantalla 11: Planilla Oficial de Carga Horaria Consolidada (`/docentes/carga-consolidada`) — *Vista: `docentes/carga-consolidada.ejs`*
* **Quién accede**: `ADMINISTRADOR`, `PLANIFICADOR`, `COORDINADOR_PFG` (el `DOCENTE` recibe `403`).
* **Qué ocurre allí**:
  - Consolida por cada profesor: dedicación (`DE/TC/MT/TV`), horas de docencia directa, horas de proyecto/comunidad, asesoría, investigación, horas de permanencia y **estado normativo** (`EN_NORMA`, `DEFICIT` `H-05`, `SOBRECARGA` `H-04` o `SIN_ASIGNAR`).
  - **`COORDINADOR_PFG`** ve únicamente a los docentes con asignaciones en sus programas (mostrando su carga total real para evitar sobrecargas cruzadas entre PFG).

---

### 3.7. Períodos Académicos, Oferta de Secciones e Importación Excel

#### Pantalla 12: Períodos Académicos y Lapsos (`/periodos`) — *Vista: `periodos/index.ejs`*
* **Quién accede**: `ADMINISTRADOR`, `PLANIFICADOR`, `COORDINADOR_PFG`. Si un **`DOCENTE`** entra a `/periodos`, el sistema lo **redirige automáticamente a `/horarios`** con el aviso *"La gestión de períodos y secciones corresponde a la planificación; se muestra su horario."*
* **Acciones y qué ocurre**:
  - **Aperturar Período** (`POST /periodos`): Exclusivo **`ADMINISTRADOR` y `PLANIFICADOR`**. Crea el lapso (código, nombre, fechas, estado inicial).
  - **Cambiar Fase / Estado** (`POST /periodos/:id/estado`): Exclusivo **`ADMINISTRADOR` y `PLANIFICADOR`**.
    - Transiciones válidas: `BORRADOR` → `REGISTRO_OFERTAS` / `PLANIFICACION` → `OFERTA_APROBADA` → `ACTIVO` / `PUBLICADA` → `CERRADO`.
    - Al pasar a `REGISTRO_OFERTAS` o `PLANIFICACION`, el sistema ejecuta `validarPrerrequisitosApertura()` exigiendo que existan docentes activos, aulas activas y unidades curriculares activas.
    - **Efecto clave**: solo en `BORRADOR`, `REGISTRO_OFERTAS` o `PLANIFICACION` queda abierta la ventana para que el `COORDINADOR_PFG` cargue su oferta.
  - **Botones por fila**: `Secciones` (`/periodos/:id/secciones`), `Oferta` (`/periodos/:id/oferta`), `Horarios` (`/periodos/:id/horarios`) y `Fase` (dropdown de estado).

#### Pantalla 13: Secciones y Oferta Académica del Período (`/periodos/:id/secciones`) — *Vista: `periodos/secciones.ejs`*
* **Quién accede**: `ADMINISTRADOR`, `PLANIFICADOR`, `COORDINADOR_PFG` (`DOCENTE` redirige a `/periodos/:id/horarios`).
* **Qué ocurre allí**:
  - Muestra badge de estado de ventana (*Ventana de Ofertas Abierta*, *Oferta Aprobada*, *Período Publicado*) y 4 tarjetas Bento (Total Secciones, Con Docente, Vacantes, Matrícula Estimada).
  - **Nueva Sección / Cohorte (`POST /periodos/:id/grupos`)**: Crea el grupo estudiantil (ej. `KV BO-RC 01 A-M`) con su PFG, trayecto, tramo, matrícula, turno, sede y eje municipal. Todas las UC dentro de la misma cohorte quedan protegidas por la regla `H-03` (no solapamiento estudiantil).
  - **Nueva Asignación UC (`POST /periodos/:id/secciones`)**:
    - Al elegir PFG y Unidad Curricular, consulta en vivo `/curriculo/api/pfg/:id/unidades` y muestra la tarjeta con el **tipo de espacio, carga lectiva (`HT+HP`) y bloques de 90 min por defecto de la UC**.
    - Permite asignar directamente el docente acordado en la reunión (o dejar vacante) y hereda las horas de la UC si no se sobreescriben.
  - **Asignar / Cambiar Profesor (`POST /periodos/:id/secciones/:seccionId/asignar-profesor`)**:
    - Modal buscador inteligente que muestra en tiempo real la carga actual del profesor y cómo quedaría con esa materia (regla `H-04`).
    - Valida en servidor la restricción de movilidad de piso (`H-ACCESIBILIDAD-PISO`) si la sección ya tiene horarios y el tope máximo de dedicación (`H-04`).
  - **Eliminar Sección (`POST /periodos/:id/secciones/:seccionId/eliminar`)**: Exclusivo **`ADMINISTRADOR` y `PLANIFICADOR`**.
  - **Botón `Optimización Automática`**: Visible solo para **`ADMINISTRADOR` y `PLANIFICADOR`** (abre el modal del Solver).
* **Restricciones del `COORDINADOR_PFG`**:
  - Solo ve y crea cohortes/secciones de sus PFG (otros PFG devuelven `403`).
  - Solo puede crear secciones o asignar docentes cuando la ventana del período está abierta (`BORRADOR`, `REGISTRO_OFERTAS`, `PLANIFICACION`). Si Socioacadémico ya aprobó/publicó/cerró el período, los botones de creación se ocultan y el servidor rechaza escrituras.

#### Pantalla 14: Oferta de Carga Horaria Consolidada (`/periodos/:id/oferta`) — *Vista: `oferta/index.ejs`*
* **Quién accede**: Todos los usuarios autenticados (`requireAuth`), filtrado al alcance del `COORDINADOR_PFG`.
* **Qué ocurre allí**:
  - Muestra los grupos/cohortes con sus asignaciones de UC y docentes en el formato consolidado UBV.
  - **Exportar Oferta (.xlsx)** (`GET /periodos/:id/oferta/exportar.xlsx`): Descarga el libro Excel oficial (todos los roles autenticados).
  - **Importar Consolidado Excel (.xlsx)** (`POST /periodos/:id/oferta/importar`): Exclusivo **`ADMINISTRADOR` y `PLANIFICADOR`**. Sube el archivo `.xlsx` (máx. 15 MB), analiza hojas/filas sin tocar aún la BD y redirige a la Vista Previa.

#### Pantalla 15: Vista Previa de Importación Excel (`/periodos/:id/oferta/vista-previa`) — *Vista: `oferta/preview.ejs`*
* **Quién accede**: Exclusivo **`ADMINISTRADOR` y `PLANIFICADOR`**.
* **Qué ocurre allí**:
  - Muestra el diagnóstico previo antes de escribir en base de datos: filas leídas/válidas/descartadas, programas nuevos, UC nuevas, docentes nuevos, cohortes nuevas y posibles inconsistencias.
  - **Confirmar Importación (`POST /periodos/:id/oferta/confirmar`)**: Genera respaldo automático de la BD (`backups/`) y aplica los cambios en una transacción atómica.
  - **Cancelar (`POST /periodos/:id/oferta/cancelar`)**: Descarta el archivo analizado sin modificar la BD.

#### Pantalla 16: Inconsistencias de la Oferta (`/periodos/:id/oferta/inconsistencias`) — *Vista: `oferta/inconsistencias.ejs`*
* **Quién accede**: Todos los roles autenticados (`requireAuth`); `COORDINADOR_PFG` solo ve inconsistencias de sus programas.
* **Qué ocurre allí**:
  - Pestañas en vivo que detectan lo que la coordinación debe corregir: **Sobrecargas (`H-04`)**, **Déficits (`H-05`)**, **Docentes sin dedicación**, **Dedicación contradictoria en Excel**, **Asignaciones sin docente** y **Códigos provisionales de UC**.
  - **Confirmar Código Oficial de UC (`POST /periodos/:id/oferta/unidades/:unidadId/codigo`)**: Permitido para **`ADMINISTRADOR`**, **`PLANIFICADOR`** y **`COORDINADOR_PFG`** (solo en sus PFG). Reemplaza códigos temporales importados por el código curricular definitivo.
  - **Exportar Reporte (.xlsx)** (`GET /periodos/:id/oferta/inconsistencias.xlsx`): Descarga el listado de hallazgos en Excel.

---

### 3.8. Horarios, Motor Solver y Exportación PDF Oficial

#### Pantalla 17: Matriz Semanal de Horarios (`/horarios` → `/periodos/:id/horarios`) — *Vista: `horarios/matriz.ejs`*
* **Quién accede**: Todos los roles autenticados (`requireAuth`), con **3 niveles de comportamiento distintos**:

| Capacidad en Matriz Semanal | `ADMINISTRADOR` / `PLANIFICADOR` | `COORDINADOR_PFG` | `DOCENTE` |
| :--- | :---: | :---: | :---: |
| **Perspectivas (Docente / Aula / Asignación / Cohorte)** | ✅ Todas + filtro PFG | ✅ Sus PFG (otros programas salen como *"Ocupado: otro programa"*) | ❌ Solo `DOCENTE` con su propia ficha (redirige si pide otra) |
| **Bandeja lateral "Por Programar" y Drag & Drop** | ✅ Activo con validación `H-01`..`H-14` | ❌ Oculto (solo lectura) | ❌ Oculto (solo lectura) |
| **Eliminar bloques de la matriz** | ✅ Con auditoría | ❌ Oculto (403 en API) | ❌ Oculto (403 en API) |
| **Botón "Optimizar Vacantes (Solver)"** | ✅ Ejecuta y aplica | ❌ Oculto (403 en API) | ❌ Oculto (403 en API) |
| **Botón "Descargar Horario PDF"** | ✅ PDF Oficial UBV | ✅ PDF Oficial UBV | ✅ Su Horario PDF Oficial UBV |

* **Qué ocurre en las acciones de la Matriz**:
  - **Arrastrar y Soltar (Drag & Drop)**:
    1. Llama a `POST /periodos/:id/horarios/validar-drop` para verificar en tiempo real todas las reglas duras (`H-01` docente, `H-02` aula, `H-03` cohorte, `H-06` disponibilidad, `H-07` aforo/prelaciones, `H-08` tipo de espacio/proyecto, `H-09` traslado entre sedes, `H-13` martes 10:45-12:15 reserva institucional, `H-14` Liderazgo I/II jueves, `H-ACCESIBILIDAD-PISO`, `H-DIAS-DISPONIBILIDAD`).
    2. Si hay conflicto duro, abre el modal rojo de bloqueo normativo y prohíbe el movimiento.
    3. Si es válido, abre el modal de confirmación para elegir el aula física y escribir la **Justificación de Auditoría** (`POST /periodos/:id/horarios/mover`).
  - **Modal del Motor Solver (`partials/modal-solver.ejs`)** *(Exclusivo `ADMINISTRADOR` y `PLANIFICADOR`)*:
    1. **Diagnóstico (`GET /periodos/:id/solver/diagnostico`)**: Cuenta secciones vacantes, bloques requeridos, docentes con disponibilidad y avisa cuellos de botella antes de correr.
    2. **Ejecutar (`POST /periodos/:id/solver/ejecutar`)**: Corre **Google OR-Tools CP-SAT (WebAssembly)** o **Algoritmo Genético + LNS**, respetando pisos por salud, los 3 días acordados, disponibilidad, laboratorios/talleres, reservas de martes y bloques fijos de Liderazgo. Muestra la tabla propuesta previa sin guardar aún.
    3. **Confirmar y Aplicar (`POST /periodos/:id/solver/aplicar`)**: Guarda todos los bloques en `horarios_seccion` y registra la auditoría `ASIGNACION_AUTOMATICA_SOLVER` en una transacción.
  - **Descargar Horario PDF (`exportarHorarioPDF()`)**:
    - Genera el PDF oficial en hoja carta apaisada con el **logo oficial de la UBV (`logo-ubv.png`)**, membrete en azul (`UNIVERSIDAD BOLIVARIANA DE VENEZUELA`, `"PROFESIONALES LIDERES DEL SOCIALISMO"`, `EJE GEOPOLÍTICO REGIONAL SALTO KEREPAKUPAIVENA`, `EJE MUNICIPAL RIO CAURA`), grilla de **6 horas académicas de 40 minutos (`8:00 - 12:00`)** de Lunes a Domingo con fusión vertical (`rowSpan`) por materia, aulas/comunidad y cita de Paulo Freire al pie.

---

### 3.9. Normativa y Centro de Reportes

#### Pantalla 18: Normativa y Reportes (`/reportes`) — *Vista: `normativa/index.ejs`*
* **Quién accede**: Todos los roles autenticados (`requireAuth`).
* **Qué ocurre allí**:
  - Muestra el catálogo oficial de **Restricciones Duras (`H-01` a `H-14`)**, **Restricciones Blandas (`S-01` a `S-08` con pesos)**, tabla de límites de dedicación UBV (`DE`, `TC`, `MT`, `TV`) y bloques horarios oficiales en formato civil de 12 horas.
  - Muestra tarjetas de **Reportes Descargables filtrados por rol**:
    - **`ADMINISTRADOR` / `PLANIFICADOR` / `COORDINADOR_PFG`**: Planilla Consolidada de Carga (`/docentes/carga-consolidada`), Exportación de Oferta (`.xlsx`), Reporte de Inconsistencias (`.xlsx`) y Matriz Semanal (`/periodos/:id/horarios`).
    - **`DOCENTE`**: Su Horario (`/horarios`), Su Disponibilidad (`/mi-disponibilidad`) y la Oferta publicada (`.xlsx`). Nunca ve enlaces a pantallas donde recibiría `403`.

---

## 4. Cuentas Semilla y Verificación Automatizada

| Rol | Correo | Contraseña | Prueba E2E que valida su flujo completo |
| :--- | :--- | :--- | :--- |
| `ADMINISTRADOR` | `admin@ubv.edu.ve` | `ubv2026` | [`e2e/01-administrador.spec.ts`](../e2e/01-administrador.spec.ts) |
| `PLANIFICADOR` *(Socioacadémico)* | `planificador@ubv.edu.ve` | `ubv2026` | [`e2e/02-planificador.spec.ts`](../e2e/02-planificador.spec.ts) + [`e2e/05-ciclo-solver-y-pdf.spec.ts`](../e2e/05-ciclo-solver-y-pdf.spec.ts) |
| `COORDINADOR_PFG` | `coord.informatica@ubv.edu.ve` | `ubv2026` | [`e2e/03-coordinador-pfg.spec.ts`](../e2e/03-coordinador-pfg.spec.ts) |
| `DOCENTE` | `carlos.gomez@ubv.edu.ve` | `ubv2026` | [`e2e/04-docente.spec.ts`](../e2e/04-docente.spec.ts) |

Para ver en video cada uno de estos flujos en ejecución real, consulta **[docs/COMANDOS_Y_PRUEBAS_E2E.md](./COMANDOS_Y_PRUEBAS_E2E.md)** y ejecuta `pnpm test:e2e`.
