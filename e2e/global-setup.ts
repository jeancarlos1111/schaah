import { execFileSync } from 'child_process';
import { existsSync, unlinkSync } from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import {
  CondicionLaboral,
  DedicacionDocente,
  EscalafonDocente,
  RolUsuario,
  TipoEspacio,
} from '../src/core/domain/enums';
import { LIMITES_DEDICACION } from '../src/core/domain/rules/dedicacionRules';
import { ESPACIOS_NATURALES_SEDE_BOLIVAR } from '../src/scripts/seedEspacios';

const RAIZ = path.resolve(__dirname, '..');
const RUTA_DB_E2E = path.join(RAIZ, 'prisma/e2e.db');

export default async function globalSetup() {
  // 1. Eliminar base E2E previa para garantizar corrida 100% limpia y reproducible
  for (const sufijo of ['', '-wal', '-shm', '-journal']) {
    const f = RUTA_DB_E2E + sufijo;
    if (existsSync(f)) unlinkSync(f);
  }

  const dbUrl = `file:${RUTA_DB_E2E}`;

  // 2. Empujar esquema Prisma real a prisma/e2e.db
  execFileSync(
    path.join(RAIZ, 'node_modules/.bin/prisma'),
    ['db', 'push', '--skip-generate', '--schema', 'prisma/schema.prisma'],
    {
      cwd: RAIZ,
      env: { ...process.env, DATABASE_URL: dbUrl },
      stdio: 'pipe',
    }
  );

  // 3. Sembrar catálogos institucionales reales en prisma/e2e.db
  const prisma = new PrismaClient({ datasourceUrl: dbUrl });

  try {
    await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');

    // 3.1. Sede Principal UBV Bolívar y 43 espacios naturales oficiales
    const sedeBolivar = await prisma.sede.create({
      data: {
        codigo: 'SEDE_BOLIVAR_ANGOSTURA',
        nombre: 'Sede UBV Bolívar - Ciudad Bolívar',
        ejeTerritorial: 'Eje Geopolítico Territorial Kerepakupai Vena',
        direccion: 'Av. Germania con Calle Igualdad, Ciudad Bolívar, Mcpio. Angostura del Orinoco',
        ejeMunicipal: 'RÍO CAURA',
        esAldeaMunicipalizada: false,
        activa: true,
      },
    });

    for (const esp of ESPACIOS_NATURALES_SEDE_BOLIVAR) {
      await prisma.espacioFisico.create({
        data: {
          sedeId: sedeBolivar.id,
          codigo: esp.codigo,
          nombre: esp.nombre,
          tipo: esp.tipo,
          capacidad: esp.capacidad,
          piso: esp.piso,
          pisoNivel: esp.pisoNivel,
          activo: true,
        },
      });
    }

    // 3.2. Programas de Formación: PFG-INFO (alcance del Coordinador) y ARQ (ajeno para probar 403)
    const pfgInfo = await prisma.programaFormacion.create({
      data: {
        codigo: 'PFG-INFO',
        nombre: 'Informática para la Gestión Social',
        areaConocimiento: 'Tecnología y Ciencias Aplicadas',
        activo: true,
      },
    });

    const pfgArq = await prisma.programaFormacion.create({
      data: {
        codigo: 'ARQ',
        nombre: 'Arquitectura',
        areaConocimiento: 'Ingeniería, Arquitectura y Tecnología',
        activo: true,
      },
    });

    // 3.3. Unidades Curriculares de PFG-INFO y ARQ
    await prisma.unidadCurricular.create({
      data: {
        pfgId: pfgInfo.id,
        codigo: 'INFO-101',
        nombre: 'Algorítmica y Programación',
        trayecto: 1,
        tramo: 1,
        creditos: 4,
        horasTeoricasSemanales: 2,
        horasPracticasSemanales: 2,
        horasCampoComunitarioSemanales: 0,
        tipoEspacioRequerido: TipoEspacio.AULA_TEORICA,
        esProyectoComunitario: false,
      },
    });

    await prisma.unidadCurricular.create({
      data: {
        pfgId: pfgInfo.id,
        codigo: 'INFO-PROY-1',
        nombre: 'Proyecto I: Desarrollo Comunitario',
        trayecto: 1,
        tramo: 1,
        creditos: 6,
        horasTeoricasSemanales: 2,
        horasPracticasSemanales: 0,
        horasCampoComunitarioSemanales: 4,
        tipoEspacioRequerido: TipoEspacio.ESPACIO_COMUNITARIO_CAMPO,
        esProyectoComunitario: true,
      },
    });

    await prisma.unidadCurricular.create({
      data: {
        pfgId: pfgArq.id,
        codigo: 'ARQ-101',
        nombre: 'Taller de Diseño Arquitectónico I',
        trayecto: 1,
        tramo: 1,
        creditos: 5,
        horasTeoricasSemanales: 2,
        horasPracticasSemanales: 2,
        horasCampoComunitarioSemanales: 0,
        tipoEspacioRequerido: TipoEspacio.TALLER,
        esProyectoComunitario: false,
      },
    });

    // 3.4. Período Académico 2026-II inicialmente en BORRADOR (lo abrirá Socioacadémico/Planificador en el test)
    const periodo = await prisma.periodoAcademico.create({
      data: {
        codigo: '2026-II',
        nombre: 'Período Académico 2026-II (Semestral)',
        fechaInicio: new Date('2026-09-14'),
        fechaFin: new Date('2027-01-29'),
        estado: 'BORRADOR',
      },
    });

    // 3.5. Docente Carlos Gómez y su dedicación en el período
    const limitesTc = LIMITES_DEDICACION[DedicacionDocente.TIEMPO_COMPLETO];
    const docenteCarlos = await prisma.profesor.create({
      data: {
        cedula: 'V-15890123',
        nombres: 'Carlos',
        apellidos: 'Gómez',
        email: 'carlos.gomez@ubv.edu.ve',
        telefono: '0414-1234567',
        condicion: CondicionLaboral.ORDINARIO,
        escalafon: EscalafonDocente.ASISTENTE,
        pfgAdscripcionId: pfgInfo.id,
        activo: true,
      },
    });

    await prisma.profesorDedicacion.create({
      data: {
        profesorId: docenteCarlos.id,
        periodoId: periodo.id,
        dedicacion: DedicacionDocente.TIEMPO_COMPLETO,
        horasPermanenciaSemanales: limitesTc.maxPermanencia,
        minHorasDocenciaDirecta: limitesTc.minDocencia,
        maxHorasDocenciaDirecta: limitesTc.maxDocencia,
        sedeAdscripcionPrincipalId: sedeBolivar.id,
      },
    });

    // 3.6. Roles y los 4 Usuarios Semilla Oficiales
    const passwordHash = await bcrypt.hash('ubv2026', 10);

    const rolAdmin = await prisma.rol.create({
      data: { codigo: 'ADMINISTRADOR', nombre: 'Administrador del Sistema', esSistema: true },
    });
    const rolPlanificador = await prisma.rol.create({
      data: { codigo: 'PLANIFICADOR', nombre: 'Planificador Académico', esSistema: true },
    });
    const rolCoord = await prisma.rol.create({
      data: { codigo: 'COORDINADOR_PFG', nombre: 'Coordinador de PFG', esSistema: true },
    });
    const rolDocente = await prisma.rol.create({
      data: { codigo: 'DOCENTE', nombre: 'Profesor Docente', esSistema: true },
    });

    await prisma.usuario.create({
      data: {
        email: 'admin@ubv.edu.ve',
        passwordHash,
        nombres: 'Administrador',
        apellidos: 'Sistema',
        rol: RolUsuario.ADMINISTRADOR,
        rolRelacionId: rolAdmin.id,
      },
    });

    await prisma.usuario.create({
      data: {
        email: 'planificador@ubv.edu.ve',
        passwordHash,
        nombres: 'Planificador',
        apellidos: 'Académico',
        rol: RolUsuario.PLANIFICADOR,
        rolRelacionId: rolPlanificador.id,
      },
    });

    const usuarioCoord = await prisma.usuario.create({
      data: {
        email: 'coord.informatica@ubv.edu.ve',
        passwordHash,
        nombres: 'Pedro',
        apellidos: 'Pérez',
        rol: RolUsuario.COORDINADOR_PFG,
        rolRelacionId: rolCoord.id,
      },
    });

    await prisma.usuarioPrograma.create({
      data: {
        usuarioId: usuarioCoord.id,
        pfgId: pfgInfo.id,
      },
    });

    await prisma.usuario.create({
      data: {
        email: 'carlos.gomez@ubv.edu.ve',
        passwordHash,
        nombres: 'Carlos',
        apellidos: 'Gómez',
        rol: RolUsuario.DOCENTE,
        rolRelacionId: rolDocente.id,
        profesorId: docenteCarlos.id,
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}
