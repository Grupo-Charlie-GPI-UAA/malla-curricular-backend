import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { DataSource } from 'typeorm';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { Carrera } from '../carreras/entities/carrera.entity';
import { Facultad } from '../facultades/entities/facultad.entity';
import {
  PlanAsignatura,
  TipoPlanAsignatura,
} from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import { RequisitoCreditos } from '../prerrequisitos/entities/requisito-creditos.entity';
import { Rol } from '../roles/entities/rol.entity';
import { seedCorrelativas } from './seed-correlativas';
import { Usuario } from '../usuarios/entities/usuario.entity';

interface MateriaFormatoA {
  semestre?: number | null;
  anio_lectivo?: number | null;
  codigo?: string | null;
  codigo_sistema?: string | number | null;
  nombre?: string | null;
  creditos_presenciales?: number | null;
  creditos_practica?: number | null;
  prerrequisitos?: unknown;
}

interface PensumMateria {
  codigo_materia?: string | null;
  codigo_sistema?: string | number | null;
  nombre?: string | null;
  categoria?: string | null;
  subcategoria?: string | null;
  creditos_presenciales?: number | null;
  practica_asistida?: number | null;
  creditos_practica?: number | null;
  creditos_totales?: number | null;
  prerrequisitos?: unknown;
}

interface SecuenciaItem {
  curso?: number | null;
  semestre_nro?: number | null;
  semestre_nombre?: string | null;
  anio_lectivo?: number | null;
  codigo_materia?: string | null;
  es_slot_electiva?: boolean | null;
  slot_nombre?: string | null;
}

interface ResumenCreditos {
  creditos_carrera_establecidos?: number | null;
  creditos_totales?: number | null;
}

interface MallaJson {
  facultad?: string | null;
  carrera?: string | null;
  enfasis?: string | null;
  promocion?: string | number | null;
  anio_inicio?: number | null;
  duracion?: string | null;
  materias?: MateriaFormatoA[];
  pensum_materias?: PensumMateria[];
  malla_secuencia?: SecuenciaItem[];
  resumen_creditos?: ResumenCreditos;
}

export interface SeederLogger {
  log: (message: string) => void;
  warn: (message: string) => void;
}

export interface AtypicalReportItem {
  file: string;
  notes: string[];
}

/** Plan de estudios creado (o encontrado) a partir de un archivo JSON. */
export interface PlanCargado {
  file: string;
  filePath: string;
  planEstudioId: number;
}

export interface SeedMallasSummary {
  filesProcessed: number;
  atypicalFiles: AtypicalReportItem[];
  planesCargados: PlanCargado[];
  counts: {
    roles: number;
    usuarios: number;
    facultades: number;
    carreras: number;
    planes_estudio: number;
    asignaturas: number;
    plan_asignaturas: number;
  };
}

const STOPWORDS = new Set([
  'de',
  'del',
  'la',
  'las',
  'el',
  'los',
  'y',
  'e',
  'en',
]);

const SPANISH_ACCENTS: Record<string, string> = {
  administracion: 'Administración',
  ingenieria: 'Ingeniería',
  comunicacion: 'Comunicación',
  educacion: 'Educación',
  psicologia: 'Psicología',
  psicopedagogia: 'Psicopedagogía',
  fonoaudiologia: 'Fonoaudiología',
  odontologia: 'Odontología',
  nutricion: 'Nutrición',
  informatica: 'Informática',
  clinica: 'Clínica',
  computacion: 'Computación',
  informaticos: 'Informáticos',
};

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function extractFacultadCodigo(fileName: string, facultadNombre: string): string {
  const baseName = fileName.replace(/\.json$/i, '');
  const dashIndex = baseName.indexOf('-');
  if (dashIndex > 0) {
    return stripAccents(baseName.slice(0, dashIndex))
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 20);
  }

  const initials = stripAccents(facultadNombre)
    .split(/\s+/)
    .filter((w) => w.length > 0 && !STOPWORDS.has(w.toLowerCase()))
    .map((w) => w[0].toUpperCase())
    .join('');

  return (initials || 'FAC').slice(0, 20);
}

function humanizeSlug(slug: string): string {
  const words = slug.split(/[_-]+/).filter(Boolean);
  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (SPANISH_ACCENTS[lower]) {
        return SPANISH_ACCENTS[lower];
      }
      if (index > 0 && STOPWORDS.has(lower)) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

function resolveCarreraNombre(
  fileName: string,
  json: MallaJson,
  notes: string[],
): string {
  const baseName = fileName.replace(/\.json$/i, '');
  const dashIndex = baseName.indexOf('-');
  const slug = dashIndex > 0 ? baseName.slice(dashIndex + 1) : baseName;

  const rawCarrera = (json.carrera ?? '').trim();
  const isCorrupted = !rawCarrera || /^[\d\s-]+$/.test(rawCarrera);

  let carreraBase = rawCarrera;
  if (isCorrupted) {
    carreraBase = humanizeSlug(slug);
    notes.push(
      `Campo "carrera" atípico ("${rawCarrera || 'vacío'}"), normalizado desde el archivo a "${carreraBase}"`,
    );
  }

  const enfasis = (json.enfasis ?? '').trim();
  const fullName = enfasis ? `${carreraBase} - ${enfasis}` : carreraBase;
  return fullName.slice(0, 150);
}

function generateCarreraCodigo(
  fileName: string,
  facultadCodigo: string,
): string {
  const baseName = fileName.replace(/\.json$/i, '');
  const dashIndex = baseName.indexOf('-');
  const slug = dashIndex > 0 ? baseName.slice(dashIndex + 1) : baseName;

  const tokens = stripAccents(slug)
    .split(/[^a-zA-Z0-9]+/)
    .filter((t) => t.length > 0 && !STOPWORDS.has(t.toLowerCase()))
    .map((t) => t.toUpperCase());

  if (tokens.length === 1) {
    const direct = `${facultadCodigo}-${tokens[0]}`;
    if (direct.length <= 20) {
      return direct;
    }
  }

  const abbrevLen = tokens.length >= 4 ? 3 : 3;
  const compact = tokens
    .map((t) => t.slice(0, abbrevLen))
    .join('');
  const candidate = `${facultadCodigo}-${compact}`;

  if (candidate.length <= 20) {
    return candidate;
  }

  const hash = createHash('sha256')
    .update(baseName.toLowerCase())
    .digest('hex')
    .slice(0, 4)
    .toUpperCase();
  return `${candidate.slice(0, 15)}-${hash}`;
}

function parseDuracionSemestres(duracion?: string | null): number {
  if (!duracion) {
    return 10;
  }
  const match = duracion.match(/(\d+(?:[.,]\d+)?)/);
  if (!match) {
    return 10;
  }
  const years = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(years) || years <= 0) {
    return 10;
  }
  return Math.max(1, Math.round(years * 2));
}

function isGenericOptativaSlot(
  codigo: string | null | undefined,
  nombre: string | null | undefined,
): boolean {
  const cleanCode = (codigo ?? '').trim();
  const cleanName = (nombre ?? '').trim().toUpperCase();

  if (!cleanCode) {
    return true;
  }
  if (/^(OPTATIVA|ELECTIVA)\b/.test(cleanCode.toUpperCase())) {
    return true;
  }
  if (
    /^(OPTATIVA|ELECTIVA)\b/.test(cleanName) &&
    !/^[A-Z]{2,6}-?\d+/.test(cleanCode.toUpperCase())
  ) {
    return true;
  }
  return false;
}

function resolveMallasDirectory(): string | null {
  const candidates = [
    path.join(process.cwd(), 'data', 'mallas'),
    path.join(__dirname, '..', '..', 'data', 'mallas'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      return candidate;
    }
  }
  return null;
}

function loadEnvIfNeeded(): void {
  if (process.env.DATABASE_URL || (process.env.DB_HOST && process.env.DB_NAME)) {
    return;
  }
  const envPath = path.join(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) {
    return;
  }
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) {
      continue;
    }
    const key = trimmed.slice(0, eqIdx).trim();
    const rawVal = trimmed.slice(eqIdx + 1).trim();
    const value = rawVal.replace(/^["']|["']$/g, '');
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

export async function seedMallas(
  dataSource: DataSource,
  logger: SeederLogger = console,
): Promise<SeedMallasSummary> {
  const mallasDir = resolveMallasDirectory();

  const facultadRepo = dataSource.getRepository(Facultad);
  const carreraRepo = dataSource.getRepository(Carrera);
  const planEstudioRepo = dataSource.getRepository(PlanEstudio);
  const asignaturaRepo = dataSource.getRepository(Asignatura);
  const planAsignaturaRepo = dataSource.getRepository(PlanAsignatura);
  const rolRepo = dataSource.getRepository(Rol);
  const usuarioRepo = dataSource.getRepository(Usuario);

  const atypicalFiles: AtypicalReportItem[] = [];
  const planesCargados: PlanCargado[] = [];

  if (!mallasDir) {
    logger.warn(
      'No se encontró el directorio data/mallas/. Se omitió la carga masiva de mallas.',
    );
    return {
      filesProcessed: 0,
      atypicalFiles,
      planesCargados,
      counts: {
        roles: await rolRepo.count(),
        usuarios: await usuarioRepo.count(),
        facultades: await facultadRepo.count(),
        carreras: await carreraRepo.count(),
        planes_estudio: await planEstudioRepo.count(),
        asignaturas: await asignaturaRepo.count(),
        plan_asignaturas: await planAsignaturaRepo.count(),
      },
    };
  }

  const files = fs
    .readdirSync(mallasDir)
    .filter((f) => f.toLowerCase().endsWith('.json'))
    .sort((a, b) => a.localeCompare(b));

  logger.log(
    `Iniciando carga idempotente de ${files.length} mallas desde ${mallasDir}...`,
  );

  // Cache in memory for fast idempotent lookups during this run
  const facultadCache = new Map<string, Facultad>();
  for (const f of await facultadRepo.find()) {
    facultadCache.set(f.codigo.toUpperCase(), f);
  }

  const carreraCache = new Map<string, Carrera>();
  for (const c of await carreraRepo.find()) {
    carreraCache.set(c.codigo.toUpperCase(), c);
  }

  const asignaturaCache = new Map<string, Asignatura>();
  for (const a of await asignaturaRepo.find()) {
    asignaturaCache.set(a.codigo.toUpperCase(), a);
  }

  const upsertAsignatura = async (params: {
    codigo: string;
    nombre: string;
    horasTeoricas: number;
    horasPracticas: number;
    creditos: number;
  }): Promise<Asignatura> => {
    const code = params.codigo.trim().toUpperCase().slice(0, 30);
    const existing = asignaturaCache.get(code);
    if (existing) {
      return existing;
    }

    const created = await asignaturaRepo.save(
      asignaturaRepo.create({
        codigo: code,
        nombre: params.nombre.trim().slice(0, 150),
        creditos: params.creditos,
        horas_teoricas: params.horasTeoricas,
        horas_practicas: params.horasPracticas,
        activo: true,
      }),
    );
    asignaturaCache.set(code, created);
    return created;
  };

  for (const file of files) {
    const filePath = path.join(mallasDir, file);
    const notes: string[] = [];
    const json = JSON.parse(fs.readFileSync(filePath, 'utf8')) as MallaJson;

    const facultadNombre = (json.facultad ?? 'Facultad UAA').trim().slice(0, 150);
    const facultadCodigo = extractFacultadCodigo(file, facultadNombre);

    let facultad = facultadCache.get(facultadCodigo);
    if (!facultad) {
      facultad = await facultadRepo.save(
        facultadRepo.create({
          codigo: facultadCodigo,
          nombre: facultadNombre,
          activo: true,
        }),
      );
      facultadCache.set(facultadCodigo, facultad);
    }

    const carreraNombre = resolveCarreraNombre(file, json, notes);
    const carreraCodigo = generateCarreraCodigo(file, facultadCodigo);

    const hasFormatoA = Array.isArray(json.materias);
    const hasPensum = Array.isArray(json.pensum_materias);
    const hasSecuencia = Array.isArray(json.malla_secuencia);

    let duracionSemestres = 10;
    if (hasFormatoA && json.materias && json.materias.length > 0) {
      duracionSemestres = Math.max(
        1,
        ...json.materias.map((m) => Number(m.semestre) || 1),
      );
    } else if (hasSecuencia && json.malla_secuencia && json.malla_secuencia.length > 0) {
      notes.push(
        'Usa estructura pensum_materias + malla_secuencia (en lugar de materias)',
      );
      duracionSemestres = Math.max(
        1,
        ...json.malla_secuencia.map((s) => Number(s.semestre_nro) || 1),
      );
    } else if (hasPensum) {
      duracionSemestres = parseDuracionSemestres(json.duracion);
      notes.push(
        `Usa solo pensum_materias sin malla_secuencia/semestre; distribuido en ${duracionSemestres} semestres según duración ("${json.duracion ?? 'N/D'}")`,
      );
    } else {
      notes.push('No contiene materias ni pensum_materias');
    }

    let carrera = carreraCache.get(carreraCodigo);
    if (!carrera) {
      carrera = await carreraRepo.save(
        carreraRepo.create({
          codigo: carreraCodigo,
          nombre: carreraNombre,
          titulo_otorgado: carreraNombre.slice(0, 200),
          duracion_semestres: duracionSemestres,
          activo: true,
          facultad_id: facultad.id,
          facultad,
        }),
      );
      carreraCache.set(carreraCodigo, carrera);
    }

    const anioVigencia = Number(json.anio_inicio) || 2026;
    const promocionStr =
      json.promocion !== null &&
      json.promocion !== undefined &&
      String(json.promocion).trim() !== ''
        ? String(json.promocion).trim()
        : '';

    const codigoResolucion = (
      promocionStr
        ? `RES-${carreraCodigo}-${anioVigencia}-P${promocionStr}`
        : `RES-${carreraCodigo}-${anioVigencia}`
    ).slice(0, 100);

    const nombrePlan = (
      promocionStr
        ? `Plan ${anioVigencia} (Prom. ${promocionStr})`
        : `Plan ${anioVigencia}`
    ).slice(0, 150);

    let totalCreditos = 0;
    if (hasFormatoA && json.materias) {
      totalCreditos = json.materias.reduce(
        (sum, m) =>
          sum +
          Number(m.creditos_presenciales ?? 0) +
          Number(m.creditos_practica ?? 0),
        0,
      );
    } else if (
      json.resumen_creditos?.creditos_carrera_establecidos ||
      json.resumen_creditos?.creditos_totales
    ) {
      totalCreditos = Number(
        json.resumen_creditos.creditos_carrera_establecidos ??
          json.resumen_creditos.creditos_totales ??
          0,
      );
    } else if (hasPensum && json.pensum_materias) {
      totalCreditos = json.pensum_materias.reduce(
        (sum, m) =>
          sum +
          Number(m.creditos_presenciales ?? 0) +
          Number(m.practica_asistida ?? m.creditos_practica ?? 0),
        0,
      );
    }

    let planEstudio = await planEstudioRepo.findOne({
      where: {
        carrera_id: carrera.id,
        codigo_resolucion: codigoResolucion,
      },
    });

    if (!planEstudio) {
      planEstudio = await planEstudioRepo.save(
        planEstudioRepo.create({
          codigo_resolucion: codigoResolucion,
          anio_vigencia: anioVigencia,
          nombre_plan: nombrePlan,
          total_creditos: totalCreditos,
          vigente: true,
          carrera_id: carrera.id,
          carrera,
        }),
      );
    }

    planesCargados.push({ file, filePath, planEstudioId: planEstudio.id });

    // Build subject catalog (find-or-create by codigo) and plan_asignaturas items
    interface PendingPlanAsignatura {
      numero_semestre: number;
      tipo: TipoPlanAsignatura;
      asignatura: Asignatura | null;
    }

    const pendingItems: PendingPlanAsignatura[] = [];

    if (hasFormatoA && json.materias) {
      for (const m of json.materias) {
        const semestre = Math.max(1, Number(m.semestre) || 1);
        const horasTeoricas = Number(m.creditos_presenciales ?? 0);
        const horasPracticas = Number(m.creditos_practica ?? 0);
        const creditos = horasTeoricas + horasPracticas;

        if (isGenericOptativaSlot(m.codigo, m.nombre)) {
          pendingItems.push({
            numero_semestre: semestre,
            tipo: TipoPlanAsignatura.OPTATIVA,
            asignatura: null,
          });
        } else {
          const asignatura = await upsertAsignatura({
            codigo: String(m.codigo),
            nombre: String(m.nombre ?? m.codigo),
            horasTeoricas,
            horasPracticas,
            creditos,
          });
          pendingItems.push({
            numero_semestre: semestre,
            tipo: TipoPlanAsignatura.OBLIGATORIA,
            asignatura,
          });
        }
      }
    } else if (hasPensum && json.pensum_materias) {
      const pensumByCode = new Map<string, PensumMateria>();
      for (const pm of json.pensum_materias) {
        const rawCode = (pm.codigo_materia ?? '').trim().toUpperCase();
        if (!rawCode || isGenericOptativaSlot(rawCode, pm.nombre)) {
          continue;
        }
        pensumByCode.set(rawCode, pm);
        const horasTeoricas = Number(pm.creditos_presenciales ?? 0);
        const horasPracticas = Number(
          pm.practica_asistida ?? pm.creditos_practica ?? 0,
        );
        const creditos =
          horasTeoricas + horasPracticas || Number(pm.creditos_totales ?? 0);

        await upsertAsignatura({
          codigo: rawCode,
          nombre: String(pm.nombre ?? rawCode),
          horasTeoricas,
          horasPracticas,
          creditos,
        });
      }

      if (hasSecuencia && json.malla_secuencia && json.malla_secuencia.length > 0) {
        for (const seq of json.malla_secuencia) {
          const semestre = Math.max(1, Number(seq.semestre_nro) || 1);
          const rawCode = (seq.codigo_materia ?? '').trim().toUpperCase();

          if (seq.es_slot_electiva || !rawCode) {
            pendingItems.push({
              numero_semestre: semestre,
              tipo: TipoPlanAsignatura.OPTATIVA,
              asignatura: null,
            });
            continue;
          }

          let asignatura = asignaturaCache.get(rawCode);
          if (!asignatura) {
            notes.push(
              `Código "${rawCode}" referenciado en malla_secuencia no existe en pensum_materias; creado con créditos en 0`,
            );
            asignatura = await upsertAsignatura({
              codigo: rawCode,
              nombre: rawCode,
              horasTeoricas: 0,
              horasPracticas: 0,
              creditos: 0,
            });
          }

          const pensumMeta = pensumByCode.get(rawCode);
          const esOptativa = /electiv|optativ/i.test(
            pensumMeta?.subcategoria ?? '',
          );

          pendingItems.push({
            numero_semestre: semestre,
            tipo: esOptativa
              ? TipoPlanAsignatura.OPTATIVA
              : TipoPlanAsignatura.OBLIGATORIA,
            asignatura,
          });
        }
      } else {
        // Format C: distribute pensum_materias evenly across duracionSemestres
        const validSubjects = json.pensum_materias.filter((pm) =>
          Boolean((pm.codigo_materia ?? '').trim()),
        );
        const total = validSubjects.length;
        for (let idx = 0; idx < total; idx++) {
          const pm = validSubjects[idx];
          const rawCode = String(pm.codigo_materia).trim().toUpperCase();
          const semestre = Math.min(
            duracionSemestres,
            Math.floor((idx * duracionSemestres) / Math.max(1, total)) + 1,
          );
          const esOptativa = /electiv|optativ/i.test(pm.subcategoria ?? '');
          const asignatura = asignaturaCache.get(rawCode) ?? null;

          pendingItems.push({
            numero_semestre: semestre,
            tipo: esOptativa
              ? TipoPlanAsignatura.OPTATIVA
              : TipoPlanAsignatura.OBLIGATORIA,
            asignatura,
          });
        }
      }
    }

    // Idempotency guard for plan_asignaturas: skip if already populated for this plan
    const existingPlanItemsCount = await planAsignaturaRepo.count({
      where: { plan_estudio_id: planEstudio.id },
    });

    if (existingPlanItemsCount === 0 && pendingItems.length > 0) {
      const ordenPorSemestre = new Map<number, number>();
      const entitiesToSave = pendingItems.map((item) => {
        const nextOrden = (ordenPorSemestre.get(item.numero_semestre) ?? 0) + 1;
        ordenPorSemestre.set(item.numero_semestre, nextOrden);

        return planAsignaturaRepo.create({
          numero_semestre: item.numero_semestre,
          tipo: item.tipo,
          orden: nextOrden,
          plan_estudio_id: planEstudio.id,
          plan_estudio: planEstudio,
          asignatura_id: item.asignatura ? item.asignatura.id : null,
          asignatura: item.asignatura,
        });
      });

      await planAsignaturaRepo.save(entitiesToSave);
    }

    if (notes.length > 0) {
      atypicalFiles.push({ file, notes });
    }
  }

  const counts = {
    roles: await rolRepo.count(),
    usuarios: await usuarioRepo.count(),
    facultades: await facultadRepo.count(),
    carreras: await carreraRepo.count(),
    planes_estudio: await planEstudioRepo.count(),
    asignaturas: await asignaturaRepo.count(),
    plan_asignaturas: await planAsignaturaRepo.count(),
  };

  logger.log(
    `Carga de mallas finalizada (${files.length} archivos). Totales -> facultades: ${counts.facultades}, carreras: ${counts.carreras}, planes_estudio: ${counts.planes_estudio}, asignaturas: ${counts.asignaturas}, plan_asignaturas: ${counts.plan_asignaturas}`,
  );

  return {
    filesProcessed: files.length,
    atypicalFiles,
    planesCargados,
    counts,
  };
}

async function runCli(): Promise<void> {
  loadEnvIfNeeded();

  const databaseUrl = process.env.DATABASE_URL?.trim();
  const synchronize = process.env.DB_SYNCHRONIZE !== 'false';

  const dataSource = new DataSource({
    type: 'postgres',
    ...(databaseUrl
      ? {
          url: databaseUrl,
          ssl: { rejectUnauthorized: false },
        }
      : {
          host: process.env.DB_HOST ?? 'localhost',
          port: Number(process.env.DB_PORT ?? '5432'),
          username: process.env.DB_USERNAME ?? 'postgres',
          password: process.env.DB_PASSWORD ?? '',
          database: process.env.DB_NAME ?? 'malla_curricular_uaa',
        }),
    entities: [
      Rol,
      Usuario,
      Facultad,
      Carrera,
      PlanEstudio,
      Asignatura,
      PlanAsignatura,
      Correlativa,
      RequisitoCreditos,
    ],
    synchronize,
  });

  await dataSource.initialize();

  try {
    const summary = await seedMallas(dataSource, console);
    await seedCorrelativas(dataSource, summary.planesCargados, console);

    console.log('\n=== CONTEO FINAL EN BASE DE DATOS ===');
    console.table(summary.counts);

    if (summary.atypicalFiles.length > 0) {
      console.log(
        `\n=== ARCHIVOS CON FORMATO ATÍPICO MANEJADOS (${summary.atypicalFiles.length}) ===`,
      );
      for (const item of summary.atypicalFiles) {
        console.log(`- ${item.file}:`);
        for (const note of item.notes) {
          console.log(`    * ${note}`);
        }
      }
    }
  } finally {
    await dataSource.destroy();
  }
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error('Error ejecutando seed-mallas:', err);
    process.exit(1);
  });
}
