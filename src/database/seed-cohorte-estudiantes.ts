import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { RoleName } from '../auth/constants/roles.constant';
import {
  EstadoHistorial,
  HistorialAcademico,
} from '../historial-academico/entities/historial-academico.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import { RequisitoCreditos } from '../prerrequisitos/entities/requisito-creditos.entity';
import { Rol } from '../roles/entities/rol.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import type { SeederLogger } from './seed-mallas';

const ESTUDIANTES_POR_PLAN = 22;
const UMBRAL_IDEMPOTENCIA = 400;
const CHUNK_SIZE = 500;
const PASSWORD_DEMO_ESTUDIANTES = 'Uaa2026*';

const PERIODOS_FINALIZADO = [
  '2022/Otoño',
  '2022/Primavera',
  '2023/Otoño',
  '2023/Primavera',
  '2024/Otoño',
  '2024/Primavera',
  '2025/Otoño',
  '2025/Primavera',
  '2026/Otoño',
  '2026/Otoño',
];

const PERIODOS_HISTORICOS_REVERSA = [
  '2026/Otoño',
  '2025/Primavera',
  '2025/Otoño',
  '2024/Primavera',
  '2024/Otoño',
  '2023/Primavera',
  '2023/Otoño',
  '2022/Primavera',
  '2022/Otoño',
];

const PRIMEROS_NOMBRES_MASCULINOS = [
  'Mauro',
  'Carlos',
  'Diego',
  'Lucas',
  'Matías',
  'Sebastián',
  'Jorge',
  'Rodrigo',
  'Fernando',
  'Esteban',
  'Gabriel',
  'Alejandro',
  'Ignacio',
  'Nicolás',
  'Oscar',
  'Pablo',
  'Hugo',
  'Cristian',
  'Fabrizio',
  'Álvaro',
  'Renato',
  'Víctor',
  'Sergio',
  'Marcos',
];

const SEGUNDOS_NOMBRES_MASCULINOS = [
  'Daniel',
  'Eduardo',
  'Andrés',
  'Javier',
  'Alberto',
  'Miguel',
  'José',
  'Luis',
  'Antonio',
  'Raúl',
  'Enrique',
  'David',
  'Martín',
  'Ramón',
  'Rafael',
  'Fabián',
  'Ezequiel',
  'Adrián',
  'César',
  'Iván',
];

const PRIMEROS_NOMBRES_FEMENINOS = [
  'María',
  'Sofía',
  'Camila',
  'Valentina',
  'Lucía',
  'Andrea',
  'Natalia',
  'Patricia',
  'Verónica',
  'Gabriela',
  'Florencia',
  'Leticia',
  'Belén',
  'Romina',
  'Fátima',
  'Araceli',
  'Carolina',
  'Cecilia',
  'Noelia',
  'Tamara',
  'Milagros',
  'Jazmín',
  'Liz',
  'Diana',
];

const SEGUNDOS_NOMBRES_FEMENINOS = [
  'Fernanda',
  'Belén',
  'Luján',
  'Paz',
  'Victoria',
  'Alejandra',
  'Carolina',
  'Beatriz',
  'Cecilia',
  'Raquel',
  'Noemí',
  'Soledad',
  'Guadalupe',
  'Elena',
  'Inés',
  'Mercedes',
  'Celeste',
  'Monserrat',
  'Isabel',
  'Estefanía',
];

const APELLIDOS_PARAGUAYOS = [
  'Silvero',
  'Riveros',
  'González',
  'Benítez',
  'Martínez',
  'López',
  'Giménez',
  'Vera',
  'Duarte',
  'Ramírez',
  'Villalba',
  'Rojas',
  'Ortiz',
  'Cáceres',
  'Acosta',
  'Núñez',
  'Ayala',
  'Báez',
  'Caballero',
  'Cardozo',
  'Chamorro',
  'Coronel',
  'Delgado',
  'Domínguez',
  'Escobar',
  'Espínola',
  'Fernández',
  'Ferreira',
  'Franco',
  'Galeano',
  'Insfrán',
  'Lezcano',
  'Maidana',
  'Medina',
  'Mendoza',
  'Morales',
  'Ocampos',
  'Paredes',
  'Peralta',
  'Sanabria',
  'Sánchez',
  'Torres',
  'Vázquez',
  'Zaracho',
  'Aquino',
  'Alvarenga',
  'Brítez',
  'Bogado',
  'Cabrera',
  'Cantero',
];

export interface MateriaPlanGrafo {
  id: number;
  plan_estudio_id: number;
  asignatura_id: number;
  numero_semestre: number;
  orden: number;
  creditos: number;
}

export interface HistorialGeneradoItem {
  asignatura_id: number;
  plan_estudio_id: number;
  periodo: string;
  nota: number | null;
  estado: EstadoHistorial;
  intento: number;
}

export interface SeedCohorteSummary {
  skipped: boolean;
  reason?: string;
  planesProcesados: number;
  usuariosGenerados: number;
  historialesGenerados: number;
}

function normalizarAsciiMinuscula(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function obtenerSiglaFacultad(
  codigo?: string | null,
  nombre?: string | null,
): string {
  const cleanCode = normalizarAsciiMinuscula(codigo ?? '').replace(
    /[^a-z0-9]/g,
    '',
  );
  if (cleanCode.length >= 2) {
    return cleanCode;
  }

  const stopwords = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e']);
  const iniciales = normalizarAsciiMinuscula(nombre ?? '')
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0 && !stopwords.has(token))
    .map((token) => token[0])
    .join('');

  return iniciales || 'fac';
}

export function obtenerInicialesNombre(nombreCompleto: string): string {
  return normalizarAsciiMinuscula(nombreCompleto)
    .split(/\s+/)
    .filter(Boolean)
    .map((palabra) => palabra.replace(/[^a-z]/g, '')[0] ?? '')
    .join('');
}

export function generarNombreYCorreoUnico(
  siglaFacultad: string,
  indiceEnCarrera: number,
  semillaBase: number,
  usedEmails: Set<string>,
): { nombre_completo: string; email: string } {
  const totalCombinacionesMax = 20000;

  for (let intento = 0; intento < totalCombinacionesMax; intento++) {
    const seq = semillaBase + intento;
    const esFemenino = seq % 2 === 1;

    const primeros = esFemenino
      ? PRIMEROS_NOMBRES_FEMENINOS
      : PRIMEROS_NOMBRES_MASCULINOS;
    const segundos = esFemenino
      ? SEGUNDOS_NOMBRES_FEMENINOS
      : SEGUNDOS_NOMBRES_MASCULINOS;

    // Caso especial determinista para el alumno #1 del primer plan: Mauro Daniel Silvero Riveros
    let nombre1: string;
    let nombre2: string;
    let apellido1: string;
    let apellido2: string;

    if (semillaBase === 0 && intento === 0) {
      nombre1 = PRIMEROS_NOMBRES_MASCULINOS[0]; // Mauro
      nombre2 = SEGUNDOS_NOMBRES_MASCULINOS[0]; // Daniel
      apellido1 = APELLIDOS_PARAGUAYOS[0]; // Silvero
      apellido2 = APELLIDOS_PARAGUAYOS[1]; // Riveros
    } else {
      const i1 = (seq * 7 + intento * 3) % primeros.length;
      const i2 = (seq * 11 + intento * 5 + Math.floor(seq / primeros.length)) % segundos.length;
      const a1 = (seq * 13 + intento * 7) % APELLIDOS_PARAGUAYOS.length;
      let a2 =
        (seq * 17 + intento * 11 + 1 + Math.floor(seq / APELLIDOS_PARAGUAYOS.length)) %
        APELLIDOS_PARAGUAYOS.length;
      if (a2 === a1) {
        a2 = (a2 + 1) % APELLIDOS_PARAGUAYOS.length;
      }

      nombre1 = primeros[i1];
      nombre2 = segundos[i2];
      apellido1 = APELLIDOS_PARAGUAYOS[a1];
      apellido2 = APELLIDOS_PARAGUAYOS[a2];
    }

    const nombreCompleto = `${nombre1} ${nombre2} ${apellido1} ${apellido2}`;
    const iniciales = obtenerInicialesNombre(nombreCompleto);
    const email = `est_${siglaFacultad}_${iniciales}_${indiceEnCarrera}@uaa.edu.py`;

    if (!usedEmails.has(email)) {
      usedEmails.add(email);
      return { nombre_completo: nombreCompleto, email };
    }
  }

  // Fallback de seguridad absoluta (nunca debería alcanzarse con el pool actual)
  const fallbackName = `Estudiante Demo Uaa ${semillaBase}`;
  const fallbackEmail = `est_${siglaFacultad}_edu${semillaBase}_${indiceEnCarrera}@uaa.edu.py`;
  usedEmails.add(fallbackEmail);
  return { nombre_completo: fallbackName, email: fallbackEmail };
}

function notaDeterminista(semilla: number, min: number, max: number): number {
  const rango = max - min + 1;
  return min + (Math.abs(semilla) % rango);
}

function periodoAprobadoParaSemestre(
  semestreMateria: number,
  semestreActual: number,
): string {
  const distancia = Math.max(0, semestreActual - 1 - semestreMateria);
  const idx = Math.min(distancia, PERIODOS_HISTORICOS_REVERSA.length - 1);
  return PERIODOS_HISTORICOS_REVERSA[idx];
}

export function generarHistorialPerfil(
  indiceEnCarrera: number,
  planId: number,
  materiasPlan: MateriaPlanGrafo[],
  correlativasPorPa: Map<number, number[]>,
  creditosMinimosPorPa: Map<number, number>,
  semillaPlan: number,
): { activo: boolean; registros: HistorialGeneradoItem[] } {
  const ordenadas = [...materiasPlan].sort(
    (a, b) =>
      a.numero_semestre - b.numero_semestre || a.orden - b.orden || a.id - b.id,
  );

  if (ordenadas.length === 0) {
    return { activo: indiceEnCarrera !== 22, registros: [] };
  }

  const maxSemestre = Math.max(...ordenadas.map((m) => m.numero_semestre));
  const paById = new Map<number, MateriaPlanGrafo>(
    ordenadas.map((m) => [m.id, m]),
  );

  const registros: HistorialGeneradoItem[] = [];
  const aprobadasPaIds = new Set<number>();
  const aprobadasAsigIds = new Set<number>();
  const asignaturasRegistradas = new Set<number>();
  let creditosAprobados = 0;

  const puedeCursar = (pa: MateriaPlanGrafo): boolean => {
    const reqs = correlativasPorPa.get(pa.id) ?? [];
    for (const reqPaId of reqs) {
      const reqPa = paById.get(reqPaId);
      if (reqPa) {
        if (
          !aprobadasPaIds.has(reqPa.id) &&
          !aprobadasAsigIds.has(reqPa.asignatura_id)
        ) {
          return false;
        }
      }
    }
    const minCreditos = creditosMinimosPorPa.get(pa.id) ?? 0;
    return creditosAprobados >= minCreditos;
  };

  const registrar = (
    pa: MateriaPlanGrafo,
    estado: EstadoHistorial,
    nota: number | null,
    periodo: string,
  ): boolean => {
    if (asignaturasRegistradas.has(pa.asignatura_id)) {
      return false;
    }
    asignaturasRegistradas.add(pa.asignatura_id);
    registros.push({
      asignatura_id: pa.asignatura_id,
      plan_estudio_id: planId,
      periodo,
      nota: estado === EstadoHistorial.EN_CURSO ? null : nota,
      estado,
      intento: 1,
    });
    if (
      estado === EstadoHistorial.APROBADO ||
      estado === EstadoHistorial.CONVALIDADO
    ) {
      aprobadasPaIds.add(pa.id);
      if (!aprobadasAsigIds.has(pa.asignatura_id)) {
        aprobadasAsigIds.add(pa.asignatura_id);
        creditosAprobados += pa.creditos;
      }
    }
    return true;
  };

  // Perfil 1..3: 3 Finalizados (activo = true, 100% de las materias en APROBADO, notas 3..5)
  if (indiceEnCarrera >= 1 && indiceEnCarrera <= 3) {
    // Múltiples pasadas topológicas para respetar correlativas y créditos mínimos en orden cronológico
    let progreso = true;
    while (progreso) {
      progreso = false;
      for (const pa of ordenadas) {
        if (asignaturasRegistradas.has(pa.asignatura_id)) {
          continue;
        }
        if (puedeCursar(pa)) {
          const periodoIdx = Math.min(
            Math.max(0, pa.numero_semestre - 1),
            PERIODOS_FINALIZADO.length - 1,
          );
          const nota = notaDeterminista(
            semillaPlan * 31 + indiceEnCarrera * 17 + pa.id,
            3,
            5,
          );
          registrar(
            pa,
            EstadoHistorial.APROBADO,
            nota,
            PERIODOS_FINALIZADO[periodoIdx],
          );
          progreso = true;
        }
      }
    }

    // Garantizar 100% aprobadas incluso ante configuraciones atípicas de créditos mínimos
    for (const pa of ordenadas) {
      if (!asignaturasRegistradas.has(pa.asignatura_id)) {
        const periodoIdx = Math.min(
          Math.max(0, pa.numero_semestre - 1),
          PERIODOS_FINALIZADO.length - 1,
        );
        const nota = notaDeterminista(
          semillaPlan * 31 + indiceEnCarrera * 17 + pa.id,
          3,
          5,
        );
        registrar(
          pa,
          EstadoHistorial.APROBADO,
          nota,
          PERIODOS_FINALIZADO[periodoIdx],
        );
      }
    }

    return { activo: true, registros };
  }

  // Perfil 4..11: 8 Regulares (2 hasta Sem 2, 2 hasta Sem 4, 2 hasta Sem 6, 2 hasta Sem 8)
  if (indiceEnCarrera >= 4 && indiceEnCarrera <= 11) {
    const objetivoBase =
      indiceEnCarrera <= 5
        ? 2
        : indiceEnCarrera <= 7
          ? 4
          : indiceEnCarrera <= 9
            ? 6
            : 8;
    const semestreActual = Math.min(objetivoBase, Math.max(2, maxSemestre));

    // Aprobar en orden semestres anteriores (< semestreActual)
    for (let sem = 1; sem < semestreActual; sem++) {
      const delSem = ordenadas.filter((m) => m.numero_semestre === sem);
      for (const pa of delSem) {
        if (!asignaturasRegistradas.has(pa.asignatura_id) && puedeCursar(pa)) {
          const nota = notaDeterminista(
            semillaPlan * 23 + indiceEnCarrera * 13 + pa.id,
            2,
            5,
          );
          const periodo = periodoAprobadoParaSemestre(sem, semestreActual);
          registrar(pa, EstadoHistorial.APROBADO, nota, periodo);
        }
      }
    }

    // Hasta 4 materias habilitadas del semestre actual en EN_CURSO (2026/Primavera)
    let cursandoCount = 0;
    for (const pa of ordenadas.filter(
      (m) => m.numero_semestre === semestreActual,
    )) {
      if (cursandoCount >= 4) break;
      if (!asignaturasRegistradas.has(pa.asignatura_id) && puedeCursar(pa)) {
        if (registrar(pa, EstadoHistorial.EN_CURSO, null, '2026/Primavera')) {
          cursandoCount++;
        }
      }
    }

    return { activo: true, registros };
  }

  // Perfil 12..19: 8 Irregulares / Recursantes
  if (indiceEnCarrera >= 12 && indiceEnCarrera <= 19) {
    // Contar grado de salida (cuántas materias desbloquea cada materia) para elegir troncales de Sem 1..2
    const outDegree = new Map<number, number>();
    for (const reqs of correlativasPorPa.values()) {
      for (const reqId of reqs) {
        outDegree.set(reqId, (outDegree.get(reqId) ?? 0) + 1);
      }
    }

    const candidatosTroncales = ordenadas
      .filter((m) => m.numero_semestre === 1 || m.numero_semestre === 2)
      .sort(
        (a, b) =>
          (outDegree.get(b.id) ?? 0) - (outDegree.get(a.id) ?? 0) ||
          a.numero_semestre - b.numero_semestre ||
          a.orden - b.orden,
      );

    const cantidadReprobar = indiceEnCarrera % 2 === 0 ? 1 : 2;
    const reprobadasPaIds = new Set<number>();

    if (candidatosTroncales.length > 0) {
      const poolLimit = Math.min(candidatosTroncales.length, 6);
      const startOffset = (indiceEnCarrera - 12) % poolLimit;
      for (
        let i = 0;
        i < candidatosTroncales.length &&
        reprobadasPaIds.size < cantidadReprobar;
        i++
      ) {
        const candidato =
          candidatosTroncales[(startOffset + i) % candidatosTroncales.length];
        // Evitar elegir una materia de Sem 2 cuyo requisito de Sem 1 también esté reprobado
        const reqs = correlativasPorPa.get(candidato.id) ?? [];
        const tieneReqReprobado = reqs.some((r) => reprobadasPaIds.has(r));
        if (!tieneReqReprobado) {
          reprobadasPaIds.add(candidato.id);
        }
      }
    }

    const horizontes = [4, 5, 6, 7, 4, 5, 6, 7];
    const horizonteDeseado = horizontes[(indiceEnCarrera - 12) % horizontes.length];
    const semestreHorizonte = Math.min(
      horizonteDeseado,
      Math.max(3, maxSemestre),
    );

    // Simular semestre a semestre de 1 hasta semestreHorizonte - 1 respetando el grafo real
    for (let sem = 1; sem < semestreHorizonte; sem++) {
      const delSem = ordenadas.filter((m) => m.numero_semestre === sem);
      for (const pa of delSem) {
        if (asignaturasRegistradas.has(pa.asignatura_id)) {
          continue;
        }
        if (reprobadasPaIds.has(pa.id)) {
          if (puedeCursar(pa)) {
            const periodoRep = sem === 1 ? '2024/Otoño' : '2024/Primavera';
            registrar(pa, EstadoHistorial.REPROBADO, 1, periodoRep);
          }
          continue;
        }
        if (puedeCursar(pa)) {
          const nota = notaDeterminista(
            semillaPlan * 29 + indiceEnCarrera * 19 + pa.id,
            2,
            5,
          );
          const periodo = periodoAprobadoParaSemestre(sem, semestreHorizonte);
          registrar(pa, EstadoHistorial.APROBADO, nota, periodo);
        }
      }
    }

    // Inscribir hasta 4 materias EN_CURSO de semestres superiores (3..7) habilitadas según el grafo real
    const candidatasEnCurso = [
      ...ordenadas.filter((m) => m.numero_semestre === semestreHorizonte),
      ...ordenadas.filter(
        (m) =>
          m.numero_semestre >= 3 &&
          m.numero_semestre <= Math.min(7, maxSemestre) &&
          m.numero_semestre !== semestreHorizonte,
      ),
      ...ordenadas.filter((m) => m.numero_semestre === 2),
    ];

    let cursandoCount = 0;
    for (const pa of candidatasEnCurso) {
      if (cursandoCount >= 4) break;
      if (
        !reprobadasPaIds.has(pa.id) &&
        !asignaturasRegistradas.has(pa.asignatura_id) &&
        puedeCursar(pa)
      ) {
        if (registrar(pa, EstadoHistorial.EN_CURSO, null, '2026/Primavera')) {
          cursandoCount++;
        }
      }
    }

    return { activo: true, registros };
  }

  // Perfil 20..21: 2 Ingresantes (Semestre 1 EN_CURSO en 2026/Primavera)
  if (indiceEnCarrera === 20 || indiceEnCarrera === 21) {
    const sem1 = ordenadas.filter((m) => m.numero_semestre === 1);
    for (const pa of sem1) {
      if (!asignaturasRegistradas.has(pa.asignatura_id) && puedeCursar(pa)) {
        registrar(pa, EstadoHistorial.EN_CURSO, null, '2026/Primavera');
      }
    }
    return { activo: true, registros };
  }

  // Perfil 22: 1 Inactivo (activo = false, 2 Sem 1 APROBADO (nota 2..3) + 1 Sem 1 REPROBADO (nota 1) en 2025/Otoño)
  const sem1Elegibles = ordenadas.filter(
    (m) => m.numero_semestre === 1 && puedeCursar(m),
  );
  let aprobadasInactivo = 0;
  let reprobadasInactivo = 0;

  for (const pa of sem1Elegibles) {
    if (asignaturasRegistradas.has(pa.asignatura_id)) {
      continue;
    }
    if (aprobadasInactivo < 2) {
      const nota = notaDeterminista(semillaPlan + pa.id, 2, 3);
      if (registrar(pa, EstadoHistorial.APROBADO, nota, '2025/Otoño')) {
        aprobadasInactivo++;
      }
    } else if (reprobadasInactivo < 1) {
      if (registrar(pa, EstadoHistorial.REPROBADO, 1, '2025/Otoño')) {
        reprobadasInactivo++;
      }
    } else {
      break;
    }
  }

  return { activo: false, registros };
}

async function insertarEnLotes<T extends object>(
  dataSource: DataSource,
  entity: new () => T,
  rows: Partial<T>[],
): Promise<void> {
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    await dataSource
      .createQueryBuilder()
      .insert()
      .into(entity)
      .values(chunk as never)
      .orIgnore()
      .execute();
  }
}

export async function seedCohorteEstudiantes(
  dataSource: DataSource,
  logger: SeederLogger = console,
): Promise<SeedCohorteSummary> {
  if (process.env.NODE_ENV === 'test') {
    return {
      skipped: true,
      reason: 'NODE_ENV=test',
      planesProcesados: 0,
      usuariosGenerados: 0,
      historialesGenerados: 0,
    };
  }

  const usuarioRepo = dataSource.getRepository(Usuario);
  const existentesCohorte = await usuarioRepo
    .createQueryBuilder('u')
    .where('u.email LIKE :pattern', { pattern: 'est_%@uaa.edu.py' })
    .getCount();

  if (existentesCohorte >= UMBRAL_IDEMPOTENCIA) {
    logger.log(
      `Cohorte de estudiantes demo ya cargada (${existentesCohorte} registros est_%@uaa.edu.py). Se omite generación.`,
    );
    return {
      skipped: true,
      reason: `Ya existen ${existentesCohorte} estudiantes de cohorte`,
      planesProcesados: 0,
      usuariosGenerados: 0,
      historialesGenerados: 0,
    };
  }

  const rolRepo = dataSource.getRepository(Rol);
  const rolEstudiante = await rolRepo.findOne({
    where: { nombre: RoleName.ESTUDIANTE },
  });
  if (!rolEstudiante) {
    logger.warn(
      'No se encontró el rol ESTUDIANTE; se omite seedCohorteEstudiantes.',
    );
    return {
      skipped: true,
      reason: 'Rol ESTUDIANTE no encontrado',
      planesProcesados: 0,
      usuariosGenerados: 0,
      historialesGenerados: 0,
    };
  }

  const planRepo = dataSource.getRepository(PlanEstudio);
  const planAsigRepo = dataSource.getRepository(PlanAsignatura);
  const corrRepo = dataSource.getRepository(Correlativa);
  const reqCredRepo = dataSource.getRepository(RequisitoCreditos);

  const [
    planes,
    planAsignaturas,
    correlativas,
    requisitosCreditos,
    usuariosActuales,
    passwordHash,
  ] = await Promise.all([
    planRepo.find({
      relations: { carrera: { facultad: true } },
      order: { id: 'ASC' },
    }),
    planAsigRepo.find({
      relations: { asignatura: true },
      loadEagerRelations: false,
      order: { numero_semestre: 'ASC', orden: 'ASC', id: 'ASC' },
    }),
    corrRepo.find({ loadEagerRelations: false }),
    reqCredRepo.find({ loadEagerRelations: false }),
    usuarioRepo.find({
      select: { id: true, email: true, ci: true },
      loadEagerRelations: false,
    }),
    bcrypt.hash(PASSWORD_DEMO_ESTUDIANTES, 10),
  ]);

  if (planes.length === 0) {
    logger.warn(
      'No hay planes de estudio cargados; se omite seedCohorteEstudiantes.',
    );
    return {
      skipped: true,
      reason: 'Sin planes de estudio',
      planesProcesados: 0,
      usuariosGenerados: 0,
      historialesGenerados: 0,
    };
  }

  // Agrupar estructura por plan en memoria
  const materiasPorPlan = new Map<number, MateriaPlanGrafo[]>();
  for (const pa of planAsignaturas) {
    if (pa.asignatura_id === null || !pa.asignatura) {
      continue;
    }
    const lista = materiasPorPlan.get(pa.plan_estudio_id) ?? [];
    lista.push({
      id: pa.id,
      plan_estudio_id: pa.plan_estudio_id,
      asignatura_id: pa.asignatura_id,
      numero_semestre: pa.numero_semestre,
      orden: pa.orden,
      creditos: Number(pa.asignatura.creditos) || 0,
    });
    materiasPorPlan.set(pa.plan_estudio_id, lista);
  }

  const correlativasPorPa = new Map<number, number[]>();
  for (const corr of correlativas) {
    const lista = correlativasPorPa.get(corr.plan_asignatura_id) ?? [];
    lista.push(corr.requisito_plan_asignatura_id);
    correlativasPorPa.set(corr.plan_asignatura_id, lista);
  }

  const creditosMinimosPorPa = new Map<number, number>();
  for (const req of requisitosCreditos) {
    creditosMinimosPorPa.set(req.plan_asignatura_id, req.creditos_minimos);
  }

  const usedEmails = new Set<string>(
    usuariosActuales.map((u) => u.email.trim().toLowerCase()),
  );
  const usedCis = new Set<string>(usuariosActuales.map((u) => u.ci.trim()));

  let nextCiNumber = 4100001;
  const generarCiUnico = (): string => {
    while (usedCis.has(String(nextCiNumber))) {
      nextCiNumber++;
    }
    const ci = String(nextCiNumber);
    usedCis.add(ci);
    nextCiNumber++;
    return ci;
  };

  const usuariosAInsertar: Partial<Usuario>[] = [];
  const historialesPorEmail = new Map<string, HistorialGeneradoItem[]>();

  let secuenciaGlobal = 0;

  for (let planIdx = 0; planIdx < planes.length; planIdx++) {
    const plan = planes[planIdx];
    const siglaFacultad = obtenerSiglaFacultad(
      plan.carrera?.facultad?.codigo,
      plan.carrera?.facultad?.nombre,
    );
    const materiasPlan = materiasPorPlan.get(plan.id) ?? [];

    for (let indice = 1; indice <= ESTUDIANTES_POR_PLAN; indice++) {
      const { nombre_completo, email } = generarNombreYCorreoUnico(
        siglaFacultad,
        indice,
        secuenciaGlobal,
        usedEmails,
      );
      const ci = generarCiUnico();
      const { activo, registros } = generarHistorialPerfil(
        indice,
        plan.id,
        materiasPlan,
        correlativasPorPa,
        creditosMinimosPorPa,
        planIdx + 1,
      );

      usuariosAInsertar.push({
        nombre_completo,
        ci,
        email,
        password_hash: passwordHash,
        activo,
        rol_id: rolEstudiante.id,
        plan_estudio_id: plan.id,
      });

      historialesPorEmail.set(email, registros);
      secuenciaGlobal++;
    }
  }

  await insertarEnLotes(dataSource, Usuario, usuariosAInsertar);

  // Recuperar IDs de los usuarios recién insertados en una sola consulta
  const estudiantesEnBd = await usuarioRepo
    .createQueryBuilder('u')
    .select(['u.id', 'u.email'])
    .where('u.email LIKE :pattern', { pattern: 'est_%@uaa.edu.py' })
    .getMany();

  const emailToId = new Map<string, number>();
  for (const u of estudiantesEnBd) {
    emailToId.set(u.email.trim().toLowerCase(), u.id);
  }

  const historialesAInsertar: Partial<HistorialAcademico>[] = [];
  for (const [email, items] of historialesPorEmail.entries()) {
    const usuarioId = emailToId.get(email);
    if (!usuarioId) {
      continue;
    }
    for (const item of items) {
      historialesAInsertar.push({
        usuario_id: usuarioId,
        asignatura_id: item.asignatura_id,
        plan_estudio_id: item.plan_estudio_id,
        periodo: item.periodo,
        nota: item.nota,
        estado: item.estado,
        intento: item.intento,
      });
    }
  }

  await insertarEnLotes(dataSource, HistorialAcademico, historialesAInsertar);

  logger.log(
    `Cohorte académica sembrada: ${planes.length} planes, ${usuariosAInsertar.length} estudiantes, ${historialesAInsertar.length} registros de historial académico.`,
  );

  return {
    skipped: false,
    planesProcesados: planes.length,
    usuariosGenerados: usuariosAInsertar.length,
    historialesGenerados: historialesAInsertar.length,
  };
}
