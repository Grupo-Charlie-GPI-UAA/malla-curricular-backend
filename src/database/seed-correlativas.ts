import * as fs from 'fs';
import { DataSource } from 'typeorm';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import type { PlanCargado, SeederLogger } from './seed-mallas';

interface MateriaConPrerrequisitos {
  codigo?: string | null;
  codigo_materia?: string | null;
  prerrequisitos?: unknown;
}

interface MallaConPrerrequisitos {
  materias?: MateriaConPrerrequisitos[];
  pensum_materias?: MateriaConPrerrequisitos[];
}

export interface SeedCorrelativasSummary {
  creadas: number;
  sinResolver: string[];
}

/** Misma normalización de códigos que usa seed-mallas al crear asignaturas. */
function normalizarCodigo(valor: unknown): string {
  if (typeof valor !== 'string' && typeof valor !== 'number') {
    return '';
  }
  return String(valor)
    .trim()
    .toUpperCase()
    .slice(0, 30);
}

/**
 * Carga las correlativas directas (Módulo 4) declaradas en los JSON de mallas.
 * Solo corre si la tabla está vacía, así no vuelve a crear correlativas que un
 * usuario haya borrado a propósito. Las referencias a códigos que no existen
 * en el mismo plan se informan y se omiten.
 */
export async function seedCorrelativas(
  dataSource: DataSource,
  planesCargados: PlanCargado[],
  logger: SeederLogger = console,
): Promise<SeedCorrelativasSummary> {
  const correlativaRepo = dataSource.getRepository(Correlativa);
  const planAsignaturaRepo = dataSource.getRepository(PlanAsignatura);
  const summary: SeedCorrelativasSummary = { creadas: 0, sinResolver: [] };

  if ((await correlativaRepo.count()) > 0) {
    return summary;
  }

  for (const plan of planesCargados) {
    const json = JSON.parse(
      fs.readFileSync(plan.filePath, 'utf8'),
    ) as MallaConPrerrequisitos;

    const itemsDelPlan = await planAsignaturaRepo.find({
      where: { plan_estudio_id: plan.planEstudioId },
    });
    const itemPorCodigo = new Map<string, PlanAsignatura>();
    for (const item of itemsDelPlan) {
      const codigo = item.asignatura?.codigo.toUpperCase();
      if (codigo && !itemPorCodigo.has(codigo)) {
        itemPorCodigo.set(codigo, item);
      }
    }

    const paresVistos = new Set<string>();
    const nuevas: Correlativa[] = [];
    const materias = [...(json.materias ?? []), ...(json.pensum_materias ?? [])];

    for (const materia of materias) {
      const prerrequisitos = Array.isArray(materia.prerrequisitos)
        ? (materia.prerrequisitos as unknown[])
        : [];
      if (prerrequisitos.length === 0) {
        continue;
      }

      const codigoMateria = normalizarCodigo(
        materia.codigo ?? materia.codigo_materia,
      );
      const destino = itemPorCodigo.get(codigoMateria);

      for (const valor of prerrequisitos) {
        const codigoRequisito = normalizarCodigo(valor);
        const requisito = itemPorCodigo.get(codigoRequisito);
        if (!destino || !requisito || destino.id === requisito.id) {
          summary.sinResolver.push(
            `${plan.file}: ${codigoMateria} exige ${codigoRequisito}`,
          );
          continue;
        }

        const clave = `${destino.id}-${requisito.id}`;
        if (paresVistos.has(clave)) {
          continue;
        }
        paresVistos.add(clave);
        nuevas.push(
          correlativaRepo.create({
            plan_asignatura_id: destino.id,
            requisito_plan_asignatura_id: requisito.id,
          }),
        );
      }
    }

    if (nuevas.length > 0) {
      await correlativaRepo.save(nuevas);
      summary.creadas += nuevas.length;
    }
  }

  logger.log(
    `Carga de correlativas finalizada: ${summary.creadas} creadas, ${summary.sinResolver.length} omitidas por referir a materias que no están en el plan`,
  );
  if (summary.sinResolver.length > 0) {
    logger.warn(
      `Correlativas omitidas (código inexistente en su malla):\n  - ${summary.sinResolver.join('\n  - ')}`,
    );
  }

  return summary;
}
