import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { RequisitoCreditos } from './entities/requisito-creditos.entity';
import { RequisitosCreditosService } from './requisitos-creditos.service';

describe('RequisitosCreditosService', () => {
  let service: RequisitosCreditosService;
  let requisitoRepo: jest.Mocked<
    Pick<
      Repository<RequisitoCreditos>,
      'findOne' | 'create' | 'save' | 'update' | 'remove'
    >
  >;
  let planAsignaturaRepo: jest.Mocked<Pick<Repository<PlanAsignatura>, 'findOne'>>;

  beforeEach(() => {
    requisitoRepo = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((datos) => datos as RequisitoCreditos),
      save: jest.fn((datos) => Promise.resolve({ id: 50, ...datos })),
      update: jest.fn(),
      remove: jest.fn(),
    } as never;

    planAsignaturaRepo = {
      findOne: jest.fn(({ where }) =>
        Promise.resolve(
          where.id === 1
            ? ({ id: 1, plan_estudio: { total_creditos: 240 } } as PlanAsignatura)
            : null,
        ),
      ),
    } as never;

    service = new RequisitosCreditosService(
      requisitoRepo as unknown as Repository<RequisitoCreditos>,
      planAsignaturaRepo as unknown as Repository<PlanAsignatura>,
    );
  });

  it('crea una condición válida', async () => {
    requisitoRepo.findOne
      .mockResolvedValueOnce(null) // existente
      .mockResolvedValueOnce({ id: 50 } as RequisitoCreditos); // findOne final

    await service.create({ plan_asignatura_id: 1, creditos_minimos: 180 });

    expect(requisitoRepo.save).toHaveBeenCalledWith({
      plan_asignatura_id: 1,
      creditos_minimos: 180,
    });
  });

  it('devuelve 404 si la materia no existe', async () => {
    await expect(
      service.create({ plan_asignatura_id: 99, creditos_minimos: 10 }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rechaza créditos mayores al total del plan', async () => {
    await expect(
      service.create({ plan_asignatura_id: 1, creditos_minimos: 241 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rechaza una segunda condición para la misma materia con 409', async () => {
    requisitoRepo.findOne.mockResolvedValueOnce({ id: 7 } as RequisitoCreditos);

    await expect(
      service.create({ plan_asignatura_id: 1, creditos_minimos: 100 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('permite editar solo los créditos de una condición existente', async () => {
    const existente = {
      id: 7,
      plan_asignatura_id: 1,
      creditos_minimos: 100,
    } as RequisitoCreditos;
    requisitoRepo.findOne
      .mockResolvedValueOnce(existente) // findOne(id) inicial
      .mockResolvedValueOnce(null) // existente (excluyendo id 7)
      .mockResolvedValueOnce(existente); // findOne final

    await service.update(7, { creditos_minimos: 120 });

    expect(requisitoRepo.update).toHaveBeenCalledWith(7, {
      plan_asignatura_id: 1,
      creditos_minimos: 120,
    });
  });
});
