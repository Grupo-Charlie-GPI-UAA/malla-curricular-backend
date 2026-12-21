import { DataSource } from 'typeorm';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { RequisitoCreditos } from '../prerrequisitos/entities/requisito-creditos.entity';
import {
  construirReglasCreditosParaPlan,
  seedRequisitosCreditos,
} from './seed-requisitos-creditos';

describe('seed-requisitos-creditos', () => {
  it('asigna 75 % a TFG/Tesis y 65 % a Pasantía/Práctica Profesional sin falsos positivos en Prótesis', () => {
    const reglas = construirReglasCreditosParaPlan(
      { id: 1, total_creditos: 200 },
      [
        {
          id: 10,
          numero_semestre: 5,
          orden: 1,
          asignatura_id: 100,
          asignatura: { nombre: 'PRÓTESIS Y ÓRTESIS', creditos: 6 },
        },
        {
          id: 11,
          numero_semestre: 8,
          orden: 1,
          asignatura_id: 101,
          asignatura: { nombre: 'Práctica Profesional Supervisada', creditos: 10 },
        },
        {
          id: 12,
          numero_semestre: 10,
          orden: 1,
          asignatura_id: 102,
          asignatura: { nombre: 'Trabajo Final de Grado (TFG)', creditos: 12 },
        },
      ],
    );

    expect(reglas).toEqual([
      {
        plan_asignatura_id: 11,
        creditos_minimos: 130,
        porcentaje: 0.65,
        esFallback: false,
      },
      {
        plan_asignatura_id: 12,
        creditos_minimos: 150,
        porcentaje: 0.75,
        esFallback: false,
      },
    ]);
  });

  it('usa fallback del 75 % en la última materia del último semestre cuando no hay coincidencias', () => {
    const reglas = construirReglasCreditosParaPlan(
      { id: 2, total_creditos: 0 }, // calcula suma desde materias (100 cr)
      [
        {
          id: 20,
          numero_semestre: 1,
          orden: 1,
          asignatura_id: 200,
          asignatura: { nombre: 'Derecho Civil I', creditos: 40 },
        },
        {
          id: 21,
          numero_semestre: 10,
          orden: 1,
          asignatura_id: 201,
          asignatura: { nombre: 'Derecho Procesal', creditos: 30 },
        },
        {
          id: 22,
          numero_semestre: 10,
          orden: 2,
          asignatura_id: 202,
          asignatura: { nombre: 'Derecho Notarial', creditos: 30 },
        },
      ],
    );

    // 75 % de 100 = 75, acotado por total - asignatura.creditos = 100 - 30 = 70
    expect(reglas).toEqual([
      {
        plan_asignatura_id: 22,
        creditos_minimos: 70,
        porcentaje: 0.75,
        esFallback: true,
      },
    ]);
  });

  it('omite la ejecución de forma idempotente si requisitos_creditos ya tiene registros', async () => {
    const saveMock = jest.fn();
    const requisitoRepo = {
      count: jest.fn().mockResolvedValue(5),
      create: jest.fn(),
      save: saveMock,
    };
    const planRepo = { find: jest.fn() };
    const planAsigRepo = { find: jest.fn() };

    const mockDs = {
      getRepository: jest.fn((entity: unknown) => {
        if (entity === RequisitoCreditos) return requisitoRepo;
        if (entity === PlanEstudio) return planRepo;
        if (entity === PlanAsignatura) return planAsigRepo;
        return null;
      }),
    } as unknown as DataSource;

    const logger = { log: jest.fn(), warn: jest.fn() };
    const result = await seedRequisitosCreditos(mockDs, logger);

    expect(result).toEqual({
      skipped: true,
      planesProcesados: 0,
      creadas: 0,
      fallbacksUsados: 0,
    });
    expect(saveMock).not.toHaveBeenCalled();
    expect(planRepo.find).not.toHaveBeenCalled();
  });

  it('inserta reglas válidas para múltiples planes cuando la tabla está vacía', async () => {
    const saveMock = jest.fn().mockResolvedValue([]);
    const requisitoRepo = {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn((data: Partial<RequisitoCreditos>) => data),
      save: saveMock,
    };
    const planRepo = {
      find: jest.fn().mockResolvedValue([
        { id: 1, total_creditos: 100 },
        { id: 2, total_creditos: 120 },
      ]),
    };
    const planAsigRepo = {
      find: jest.fn().mockResolvedValue([
        {
          id: 101,
          plan_estudio_id: 1,
          numero_semestre: 10,
          orden: 1,
          asignatura_id: 1,
          asignatura: { nombre: 'Tesis de Grado', creditos: 10 },
        },
        {
          id: 201,
          plan_estudio_id: 2,
          numero_semestre: 8,
          orden: 2,
          asignatura_id: 2,
          asignatura: { nombre: 'Seminario Integrador', creditos: 6 },
        },
      ]),
    };

    const mockDs = {
      getRepository: jest.fn((entity: unknown) => {
        if (entity === RequisitoCreditos) return requisitoRepo;
        if (entity === PlanEstudio) return planRepo;
        if (entity === PlanAsignatura) return planAsigRepo;
        return null;
      }),
    } as unknown as DataSource;

    const logger = { log: jest.fn(), warn: jest.fn() };
    const result = await seedRequisitosCreditos(mockDs, logger);

    expect(result).toEqual({
      skipped: false,
      planesProcesados: 2,
      creadas: 2,
      fallbacksUsados: 1,
    });
    expect(saveMock).toHaveBeenCalledWith([
      { plan_asignatura_id: 101, creditos_minimos: 75 },
      { plan_asignatura_id: 201, creditos_minimos: 90 },
    ]);
  });
});
