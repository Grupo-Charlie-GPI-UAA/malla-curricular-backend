import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { CreateRequisitoCreditosDto } from './dto/create-requisito-creditos.dto';
import { UpdateRequisitoCreditosDto } from './dto/update-requisito-creditos.dto';
import { RequisitoCreditos } from './entities/requisito-creditos.entity';

@Injectable()
export class RequisitosCreditosService {
  constructor(
    @InjectRepository(RequisitoCreditos)
    private readonly requisitoRepository: Repository<RequisitoCreditos>,
    @InjectRepository(PlanAsignatura)
    private readonly planAsignaturaRepository: Repository<PlanAsignatura>,
  ) {}

  async findAll(planEstudioId?: number): Promise<RequisitoCreditos[]> {
    return this.requisitoRepository.find({
      where:
        planEstudioId !== undefined
          ? { plan_asignatura: { plan_estudio_id: planEstudioId } }
          : {},
      relations: { plan_asignatura: true },
      order: {
        plan_asignatura: { numero_semestre: 'ASC', orden: 'ASC' },
        id: 'ASC',
      },
    });
  }

  async findOne(id: number): Promise<RequisitoCreditos> {
    const requisito = await this.requisitoRepository.findOne({
      where: { id },
      relations: { plan_asignatura: true },
    });
    if (!requisito) {
      throw new NotFoundException(
        `Requisito de créditos con id ${id} no encontrado`,
      );
    }
    return requisito;
  }

  async create(dto: CreateRequisitoCreditosDto): Promise<RequisitoCreditos> {
    await this.validar(dto.plan_asignatura_id, dto.creditos_minimos);

    const guardado = await this.requisitoRepository.save(
      this.requisitoRepository.create({
        plan_asignatura_id: dto.plan_asignatura_id,
        creditos_minimos: dto.creditos_minimos,
      }),
    );
    return this.findOne(guardado.id);
  }

  async update(
    id: number,
    dto: UpdateRequisitoCreditosDto,
  ): Promise<RequisitoCreditos> {
    const requisito = await this.findOne(id);
    const planAsignaturaId =
      dto.plan_asignatura_id ?? requisito.plan_asignatura_id;
    const creditosMinimos = dto.creditos_minimos ?? requisito.creditos_minimos;

    await this.validar(planAsignaturaId, creditosMinimos, id);

    await this.requisitoRepository.update(id, {
      plan_asignatura_id: planAsignaturaId,
      creditos_minimos: creditosMinimos,
    });
    return this.findOne(id);
  }

  async remove(id: number): Promise<{ message: string; id: number }> {
    const requisito = await this.findOne(id);
    await this.requisitoRepository.remove(requisito);
    return {
      message: `Requisito de créditos con id ${id} eliminado correctamente`,
      id,
    };
  }

  private async validar(
    planAsignaturaId: number,
    creditosMinimos: number,
    excluirId?: number,
  ): Promise<void> {
    const planAsignatura = await this.planAsignaturaRepository.findOne({
      where: { id: planAsignaturaId },
    });
    if (!planAsignatura) {
      throw new NotFoundException(
        `La materia (plan-asignatura con id ${planAsignaturaId}) no existe`,
      );
    }

    const totalPlan = planAsignatura.plan_estudio.total_creditos;
    if (creditosMinimos > totalPlan) {
      throw new BadRequestException(
        `Los créditos mínimos (${creditosMinimos}) no pueden superar el total de créditos del plan (${totalPlan})`,
      );
    }

    const existente = await this.requisitoRepository.findOne({
      where: {
        plan_asignatura_id: planAsignaturaId,
        ...(excluirId !== undefined ? { id: Not(excluirId) } : {}),
      },
    });
    if (existente) {
      throw new ConflictException(
        'Esta materia ya tiene definida una condición de créditos mínimos; edite la existente',
      );
    }
  }
}
