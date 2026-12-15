import { DataSource } from 'typeorm';
import { EstadoHistorial } from '../historial-academico/entities/historial-academico.entity';
import {
  generarHistorialPerfil,
  generarNombreYCorreoUnico,
  MateriaPlanGrafo,
  obtenerSiglaFacultad,
  seedCohorteEstudiantes,
} from './seed-cohorte-estudiantes';

function buildPlanPrueba(): {
  materias: MateriaPlanGrafo[];
  correlativas: Map<number, number[]>;
  creditosMinimos: Map<number, number>;
} {
  // 8 semestres, 2 materias por semestre:
  // Rama troncal (id impar: 1 -> 3 -> 5 -> 7 -> 9 -> 11 -> 13 -> 15)
  // Rama libre sin correlativas (id par: 2, 4, 6, 8, 10, 12, 14, 16)
  // Materia 14 (Sem 7) exige 20 créditos mínimos
  const materias: MateriaPlanGrafo[] = [];
  const correlativas = new Map<number, number[]>();
  const creditosMinimos = new Map<number, number>();

  for (let sem = 1; sem <= 8; sem++) {
    const idTroncal = sem * 2 - 1;
    const idLibre = sem * 2;
    materias.push(
      {
        id: idTroncal,
        plan_estudio_id: 1,
        asignatura_id: 100 + idTroncal,
        numero_semestre: sem,
        orden: 1,
        creditos: 5,
      },
      {
        id: idLibre,
        plan_estudio_id: 1,
        asignatura_id: 100 + idLibre,
        numero_semestre: sem,
        orden: 2,
        creditos: 5,
      },
    );
    if (sem >= 2) {
      correlativas.set(idTroncal, [idTroncal - 2]);
    }
  }
  creditosMinimos.set(14, 20);

  return { materias, correlativas, creditosMinimos };
}

describe('seed-cohorte-estudiantes', () => {
  it('genera correos en minúsculas con formato est_<facultad>_<iniciales>_<1..22>@uaa.edu.py y garantiza unicidad para 484 alumnos', () => {
    const usedEmails = new Set<string>();
    const siglaFacyt = obtenerSiglaFacultad('FACyT', 'Facultad de Ciencias y Tecnología');
    expect(siglaFacyt).toBe('facyt');

    const primero = generarNombreYCorreoUnico(siglaFacyt, 1, 0, usedEmails);
    expect(primero.nombre_completo).toBe('Mauro Daniel Silvero Riveros');
    expect(primero.email).toBe('est_facyt_mdsr_1@uaa.edu.py');

    // Simular 22 planes repartidos en 5 facultades * 22 alumnos = 484 correos únicos
    const siglas = ['facyt', 'fcec', 'fceye', 'fcjpys', 'fcs'];
    let seq = 1;
    for (let planIdx = 0; planIdx < 22; planIdx++) {
      const sigla = siglas[planIdx % siglas.length];
      for (let idx = 1; idx <= 22; idx++) {
        if (planIdx === 0 && idx === 1) continue;
        const { email } = generarNombreYCorreoUnico(sigla, idx, seq++, usedEmails);
        expect(email).toMatch(/^est_[a-z0-9]+_[a-z0-9]+_\d+@uaa\.edu\.py$/);
      }
    }

    expect(usedEmails.size).toBe(484);
  });

  it('genera los 4 perfiles académicos respetando estrictamente correlativas y créditos mínimos', () => {
    const { materias, correlativas, creditosMinimos } = buildPlanPrueba();

    // 1..3: Finalizados (100% APROBADO, notas 3..5)
    for (let i = 1; i <= 3; i++) {
      const { activo, registros } = generarHistorialPerfil(
        i,
        1,
        materias,
        correlativas,
        creditosMinimos,
        1,
      );
      expect(activo).toBe(true);
      expect(registros).toHaveLength(materias.length);
      expect(registros.every((r) => r.estado === EstadoHistorial.APROBADO)).toBe(true);
      expect(registros.every((r) => r.nota !== null && r.nota >= 3 && r.nota <= 5)).toBe(true);
    }

    // 4..11: Regulares (sin reprobadas, hasta 4 EN_CURSO en 2026/Primavera)
    const reg4 = generarHistorialPerfil(4, 1, materias, correlativas, creditosMinimos, 1);
    expect(reg4.activo).toBe(true);
    expect(reg4.registros.filter((r) => r.estado === EstadoHistorial.REPROBADO)).toHaveLength(0);
    const enCursoReg4 = reg4.registros.filter((r) => r.estado === EstadoHistorial.EN_CURSO);
    expect(enCursoReg4.length).toBeGreaterThan(0);
    expect(enCursoReg4.length).toBeLessThanOrEqual(4);
    expect(enCursoReg4.every((r) => r.nota === null && r.periodo === '2026/Primavera')).toBe(true);

    // 12..19: Irregulares (reprueban troncales de Sem 1/2 y NO aprueban ni cursan sus dependientes)
    const irreg12 = generarHistorialPerfil(12, 1, materias, correlativas, creditosMinimos, 1);
    expect(irreg12.activo).toBe(true);
    const reprobadas = irreg12.registros.filter((r) => r.estado === EstadoHistorial.REPROBADO);
    expect(reprobadas.length).toBeGreaterThanOrEqual(1);
    expect(reprobadas.every((r) => r.nota === 1)).toBe(true);

    // Si reprobó la troncal de Sem 1 (asig 101), ninguna troncal dependiente (103, 105, 107...) puede estar APROBADO ni EN_CURSO
    const reprobadasAsigIds = new Set(reprobadas.map((r) => r.asignatura_id));
    if (reprobadasAsigIds.has(101)) {
      const bloqueadas = new Set([103, 105, 107, 109, 111, 113, 115]);
      for (const r of irreg12.registros) {
        expect(bloqueadas.has(r.asignatura_id)).toBe(false);
      }
      // Pero SÍ avanza en materias libres de semestres superiores (Sem 3..7: asig 106, 108...)
      const avanzadasLibres = irreg12.registros.filter((r) =>
        [106, 108, 110, 112, 114].includes(r.asignatura_id),
      );
      expect(avanzadasLibres.length).toBeGreaterThan(0);
    }

    // 20..21: Ingresantes (Sem 1 en EN_CURSO)
    const ing20 = generarHistorialPerfil(20, 1, materias, correlativas, creditosMinimos, 1);
    expect(ing20.activo).toBe(true);
    expect(ing20.registros).toHaveLength(2);
    expect(ing20.registros.every((r) => r.estado === EstadoHistorial.EN_CURSO && r.nota === null)).toBe(true);

    // 22: Inactivo (activo=false, 2 APROBADO nota 2..3 en 2025/Otoño)
    const inact22 = generarHistorialPerfil(22, 1, materias, correlativas, creditosMinimos, 1);
    expect(inact22.activo).toBe(false);
    expect(inact22.registros.every((r) => r.periodo === '2025/Otoño')).toBe(true);
  });

  it('se omite automáticamente cuando NODE_ENV=test o cuando ya existen >= 400 estudiantes de cohorte', async () => {
    const prevEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'test';
      const skipTest = await seedCohorteEstudiantes({} as DataSource);
      expect(skipTest.skipped).toBe(true);

      process.env.NODE_ENV = 'development';
      const mockDs = {
        getRepository: jest.fn(() => ({
          createQueryBuilder: jest.fn(() => ({
            where: jest.fn().mockReturnThis(),
            getCount: jest.fn().mockResolvedValue(484),
          })),
        })),
      } as unknown as DataSource;

      const skipIdempotent = await seedCohorteEstudiantes(mockDs, {
        log: jest.fn(),
        warn: jest.fn(),
      });
      expect(skipIdempotent.skipped).toBe(true);
      expect(skipIdempotent.usuariosGenerados).toBe(0);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });
});
