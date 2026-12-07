export interface AristaCorrelativa {
  plan_asignatura_id: number;
  requisito_plan_asignatura_id: number;
}

/**
 * Indica si agregar "materiaId exige requisitoId" cerraría un ciclo, es decir,
 * si requisitoId ya exige (directa o indirectamente) a materiaId.
 */
export function generaCiclo(
  aristas: AristaCorrelativa[],
  materiaId: number,
  requisitoId: number,
): boolean {
  const requisitosPorMateria = new Map<number, number[]>();
  for (const arista of aristas) {
    const lista = requisitosPorMateria.get(arista.plan_asignatura_id) ?? [];
    lista.push(arista.requisito_plan_asignatura_id);
    requisitosPorMateria.set(arista.plan_asignatura_id, lista);
  }

  const visitados = new Set<number>();
  const pendientes = [requisitoId];
  while (pendientes.length > 0) {
    const actual = pendientes.pop() as number;
    if (actual === materiaId) {
      return true;
    }
    if (visitados.has(actual)) {
      continue;
    }
    visitados.add(actual);
    pendientes.push(...(requisitosPorMateria.get(actual) ?? []));
  }
  return false;
}
