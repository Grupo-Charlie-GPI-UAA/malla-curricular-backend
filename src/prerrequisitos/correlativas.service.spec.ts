import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { CorrelativasService } from './correlativas.service';
import { Correlativa } from './entities/correlativa.entity';

function planAsignatura(
  id: number,
  planEstudioId = 1,
  conAsignatura = true,
): PlanAsignatura {
  return {
    id,
    numero_semestre: 1,
    plan_estudio_id: planEstudioId,
    asignatura_id: conAsignatura ? id * 10 : null,
    asignatura: conAsignatura
      ? { id: id * 10, codigo: `MAT-${id}`, nombre: `Materia ${id}` }
      : null,
  } as PlanAsignatura;
}

describe('CorrelativasService', () => {
  let service: CorrelativasService;
  let correlativaRepo: jest.Mocked<
    Pick<
      Repository<Correlativa>,
      'find' | 'findOne' | 'create' | 'save' | 'update' | 'remove'
    >
  >;
  let planAsignaturaRepo: jest.Mocked<Pick<Repository<PlanAsignatura>, 'findOne'>>;
  let planAsignaturas: Map<number, PlanAsignatura>;

  beforeEach(() => {
    planAsignaturas = new Map([
      [1, planAsignatura(1)],
      [2, planAsignatura(2)],
      [3, planAsignatura(3)],
      [8, planAsignatura(8, 1, false)],
      [9, planAsignatura(9, 2)],
    ]);

    correlativaRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((datos) => datos as Correlativa),
      save: jest.fn((datos) => Promise.resolve({ id: 100, ...datos })),
      update: jest.fn(),
      remove: jest.fn(),
    } as never;

    planAsignaturaRepo = {
      findOne: jest.fn(({ where }) =>
        Promise.resolve(planAsignaturas.get(where.id) ?? null),
      ),
    } as never;

    service = new CorrelativasService(
      correlativaRepo as unknown as Repository<Correlativa>,
      planAsignaturaRepo as unknown as Repository<PlanAsignatura>,
    );
  });

  it('crea una correlativa válida', async () => {
    correlativaRepo.findOne
      .mockResolvedValueOnce(null) // duplicada
      .mockResolvedValueOnce({ id: 100 } as Correlativa); // findOne final

    const resultado = await service.create({
      plan_asignatura_id: 2,
      requisito_plan_asignatura_id: 1,
    });

    expect(correlativaRepo.save).toHaveBeenCalledWith({
      plan_asignatura_id: 2,
      requisito_plan_asignatura_id: 1,
    });
    expect(resultado).toEqual({ id: 100 });
  });

  it('rechaza que una materia sea correlativa de sí misma', async () => {
    await expect(
      service.create({ plan_asignatura_id: 1, requisito_plan_asignatura_id: 1 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('devuelve 404 si el requisito no existe', async () => {
    await expect(
      service.create({ plan_asignatura_id: 1, requisito_plan_asignatura_id: 99 }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rechaza materias de planes distintos', async () => {
    await expect(
      service.create({ plan_asignatura_id: 1, requisito_plan_asignatura_id: 9 }),
    ).rejects.toThrow('mismo plan de estudios');
  });

  it('rechaza espacios optativos sin asignatura', async () => {
    await expect(
      service.create({ plan_asignatura_id: 8, requisito_plan_asignatura_id: 1 }),
    ).rejects.toThrow('espacio optativo');
  });

  it('rechaza una correlativa duplicada con 409', async () => {
    correlativaRepo.findOne.mockResolvedValueOnce({ id: 5 } as Correlativa);

    await expect(
      service.create({ plan_asignatura_id: 2, requisito_plan_asignatura_id: 1 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rechaza una correlativa que forma un ciclo con 409', async () => {
    correlativaRepo.find.mockResolvedValueOnce([
      { id: 5, plan_asignatura_id: 1, requisito_plan_asignatura_id: 2 },
    ] as Correlativa[]);

    await expect(
      service.create({ plan_asignatura_id: 2, requisito_plan_asignatura_id: 1 }),
    ).rejects.toThrow('ciclo');
  });

  it('al editar ignora la propia correlativa al buscar ciclos', async () => {
    const existente = {
      id: 5,
      plan_asignatura_id: 1,
      requisito_plan_asignatura_id: 2,
    } as Correlativa;
    correlativaRepo.findOne
      .mockResolvedValueOnce(existente) // findOne(id) inicial
      .mockResolvedValueOnce(null) // duplicada
      .mockResolvedValueOnce(existente); // findOne final
    correlativaRepo.find.mockResolvedValueOnce([existente]);

    // Invertir la correlativa (2 exige 1) no es ciclo si se excluye la original.
    await service.update(5, {
      plan_asignatura_id: 2,
      requisito_plan_asignatura_id: 1,
    });

    expect(correlativaRepo.update).toHaveBeenCalledWith(5, {
      plan_asignatura_id: 2,
      requisito_plan_asignatura_id: 1,
    });
  });
});
