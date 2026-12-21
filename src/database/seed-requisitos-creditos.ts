import { DataSource } from 'typeorm';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { RequisitoCreditos } from '../prerrequisitos/entities/requisito-creditos.entity';
import type { SeederLogger } from './seed-mallas';

const PORCENTAJE_TFG = 0.75;
const PORCENTAJE_PASANTIA = 0.65;

const PATRONES_TFG: readonly RegExp[] = [
  /\btrabajo final\b/,
  /\btfg\b/,
  /\btesis\b/,
  /\bproyecto final\b/,
  /\btrabajo de grado\b/,
  /\bseminario de grado\b/,
  /\btaller de grado\b/,
];

const PATRONES_PASANTIA: readonly RegExp[] = [
  /\bpasantia\b/,
  /\bpractica profesional\b/,
  /\bpractica supervisada\b/,
];

export interface SeedRequisitosCreditosSummary {
  skipped: boolean;
  planesProcesados: number;
  creadas: number;
  fallbacksUsados: number;
}

export interface ReglaCreditoCalculada {
  plan_asignatura_id: number;
  creditos_minimos: number;
  porcentaje: number;
  esFallback: boolean;
}

export function normalizarNombreAsignatura(texto?: string | null): string {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function calcularCreditosValidos(
  totalCreditosPlan: number,
  creditosPlanOficial: number,
  creditosAsignatura: number,
  porcentaje: number,
): number | null {
  const maximoPorResta = totalCreditosPlan - Math.max(0, creditosAsignatura);
  const limiteSuperior =
    creditosPlanOficial > 0
      ? Math.min(creditosPlanOficial, maximoPorResta)
      : maximoPorResta;

  if (limiteSuperior < 1) {
    return null;
  }

  const calculado = Math.round(totalCreditosPlan * porcentaje);
  return Math.max(1, Math.min(calculado, limiteSuperior));
}

/**
 * Determina de forma pura y determinista las reglas de créditos mínimos para
 * un plan de estudio respetando las restricciones de `RequisitosCreditosService`.
 */
export function construirReglasCreditosParaPlan(
  plan: Pick<PlanEstudio, 'id' | 'total_creditos'>,
  planAsignaturas: Array<
    Pick<
      PlanAsignatura,
      'id' | 'numero_semestre' | 'orden' | 'asignatura_id'
    > & {
      asignatura?: { nombre?: string | null; creditos?: number | null } | null;
    }
  >,
): ReglaCreditoCalculada[] {
  const materiasConAsignatura = planAsignaturas.filter(
    (pa) => pa.asignatura_id !== null && pa.asignatura != null,
  );

  if (materiasConAsignatura.length === 0) {
    return [];
  }

  const sumaCreditosMaterias = materiasConAsignatura.reduce(
    (acc, pa) => acc + (Number(pa.asignatura?.creditos) || 0),
    0,
  );
  const creditosPlanOficial = Number(plan.total_creditos) || 0;
  const totalCreditosPlan =
    creditosPlanOficial > 0 ? creditosPlanOficial : sumaCreditosMaterias;

  if (totalCreditosPlan <= 0) {
    return [];
  }

  const ordenadas = [...materiasConAsignatura].sort(
    (a, b) =>
      a.numero_semestre - b.numero_semestre || a.orden - b.orden || a.id - b.id,
  );

  const reglas: ReglaCreditoCalculada[] = [];
  const planAsigVistos = new Set<number>();

  for (const pa of ordenadas) {
    if (planAsigVistos.has(pa.id)) {
      continue;
    }

    const nombreNorm = normalizarNombreAsignatura(pa.asignatura?.nombre);
    let porcentaje: number | null = null;

    if (PATRONES_TFG.some((patron) => patron.test(nombreNorm))) {
      porcentaje = PORCENTAJE_TFG;
    } else if (PATRONES_PASANTIA.some((patron) => patron.test(nombreNorm))) {
      porcentaje = PORCENTAJE_PASANTIA;
    }

    if (porcentaje === null) {
      continue;
    }

    const creditosMinimos = calcularCreditosValidos(
      totalCreditosPlan,
      creditosPlanOficial,
      Number(pa.asignatura?.creditos) || 0,
      porcentaje,
    );

    if (creditosMinimos !== null) {
      planAsigVistos.add(pa.id);
      reglas.push({
        plan_asignatura_id: pa.id,
        creditos_minimos: creditosMinimos,
        porcentaje,
        esFallback: false,
      });
    }
  }

  // Fallback limpio: si ninguna materia coincidió, asignar 75 % a la última materia del último semestre
  if (reglas.length === 0) {
    const ultimoSemestre = Math.max(
      ...ordenadas.map((pa) => pa.numero_semestre),
    );
    const delUltimoSemestre = ordenadas.filter(
      (pa) => pa.numero_semestre === ultimoSemestre,
    );
    const seleccionada = delUltimoSemestre[delUltimoSemestre.length - 1];

    if (seleccionada) {
      const creditosMinimos = calcularCreditosValidos(
        totalCreditosPlan,
        creditosPlanOficial,
        Number(seleccionada.asignatura?.creditos) || 0,
        PORCENTAJE_TFG,
      );

      if (creditosMinimos !== null) {
        reglas.push({
          plan_asignatura_id: seleccionada.id,
          creditos_minimos: creditosMinimos,
          porcentaje: PORCENTAJE_TFG,
          esFallback: true,
        });
      }
    }
  }

  return reglas;
}

/**
 * Precarga reglas idempotentes de créditos mínimos (Módulo 4 — EDT 4.2) para
 * materias de cierre (TFG/Tesis al 75 %, Pasantía/Práctica al 65 % o fallback
 * sobre la última materia del último semestre). Solo corre si la tabla
 * `requisitos_creditos` está vacía.
 */
export async function seedRequisitosCreditos(
  dataSource: DataSource,
  logger: SeederLogger = console,
): Promise<SeedRequisitosCreditosSummary> {
  const requisitoRepo = dataSource.getRepository(RequisitoCreditos);
  const planEstudioRepo = dataSource.getRepository(PlanEstudio);
  const planAsignaturaRepo = dataSource.getRepository(PlanAsignatura);

  const existentes = await requisitoRepo.count();
  if (existentes > 0) {
    logger.log(
      `Requisitos de créditos mínimos ya cargados (${existentes} registros). Se omite precarga.`,
    );
    return {
      skipped: true,
      planesProcesados: 0,
      creadas: 0,
      fallbacksUsados: 0,
    };
  }

  const [planes, todasPlanAsignaturas] = await Promise.all([
    planEstudioRepo.find({
      loadEagerRelations: false,
      order: { id: 'ASC' },
    }),
    planAsignaturaRepo.find({
      relations: { asignatura: true },
      loadEagerRelations: false,
      order: { numero_semestre: 'ASC', orden: 'ASC', id: 'ASC' },
    }),
  ]);

  const planAsigPorPlan = new Map<number, PlanAsignatura[]>();
  for (const pa of todasPlanAsignaturas) {
    const lista = planAsigPorPlan.get(pa.plan_estudio_id) ?? [];
    lista.push(pa);
    planAsigPorPlan.set(pa.plan_estudio_id, lista);
  }

  const nuevas: RequisitoCreditos[] = [];
  const planAsigGlobalVistos = new Set<number>();
  let fallbacksUsados = 0;

  for (const plan of planes) {
    const materiasPlan = planAsigPorPlan.get(plan.id) ?? [];
    const reglasPlan = construirReglasCreditosParaPlan(plan, materiasPlan);

    for (const regla of reglasPlan) {
      if (planAsigGlobalVistos.has(regla.plan_asignatura_id)) {
        continue;
      }
      planAsigGlobalVistos.add(regla.plan_asignatura_id);
      if (regla.esFallback) {
        fallbacksUsados++;
      }
      nuevas.push(
        requisitoRepo.create({
          plan_asignatura_id: regla.plan_asignatura_id,
          creditos_minimos: regla.creditos_minimos,
        }),
      );
    }
  }

  if (nuevas.length > 0) {
    await requisitoRepo.save(nuevas);
  }

  logger.log(
    `Carga de requisitos de créditos mínimos finalizada: ${nuevas.length} reglas creadas en ${planes.length} planes (${fallbacksUsados} por fallback).`,
  );

  return {
    skipped: false,
    planesProcesados: planes.length,
    creadas: nuevas.length,
    fallbacksUsados,
  };
}
