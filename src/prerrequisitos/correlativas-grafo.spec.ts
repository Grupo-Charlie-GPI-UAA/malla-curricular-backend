import { generaCiclo } from './correlativas-grafo';

const arista = (materia: number, requisito: number) => ({
  plan_asignatura_id: materia,
  requisito_plan_asignatura_id: requisito,
});

describe('generaCiclo', () => {
  it('no hay ciclo en un plan sin correlativas', () => {
    expect(generaCiclo([], 1, 2)).toBe(false);
  });

  it('detecta el ciclo directo (B ya exige A y se intenta A exige B)', () => {
    expect(generaCiclo([arista(2, 1)], 1, 2)).toBe(true);
  });

  it('detecta el ciclo indirecto (C → B → A y se intenta A exige C)', () => {
    expect(generaCiclo([arista(3, 2), arista(2, 1)], 1, 3)).toBe(true);
  });

  it('permite una cadena sin ciclo (A exige C cuando C exige B)', () => {
    expect(generaCiclo([arista(3, 2)], 1, 3)).toBe(false);
  });

  it('permite que dos materias compartan el mismo requisito', () => {
    expect(generaCiclo([arista(2, 1), arista(3, 1)], 4, 2)).toBe(false);
  });
});
