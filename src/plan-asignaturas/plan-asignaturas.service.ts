import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { CreatePlanAsignaturaDto } from './dto/create-plan-asignatura.dto';
import { UpdatePlanAsignaturaDto } from './dto/update-plan-asignatura.dto';
import { PlanAsignatura } from './entities/plan-asignatura.entity';

@Injectable()
export class PlanAsignaturasService {
  constructor(
    @InjectRepository(PlanAsignatura)
    private readonly planAsignaturaRepository: Repository<PlanAsignatura>,
    @InjectRepository(PlanEstudio)
    private readonly planEstudioRepository: Repository<PlanEstudio>,
    @InjectRepository(Asignatura)
    private readonly asignaturaRepository: Repository<Asignatura>,
  ) {}

  async findAll(planEstudioId?: number): Promise<PlanAsignatura[]> {
    return this.planAsignaturaRepository.find({
      where:
        planEstudioId !== undefined ? { plan_estudio_id: planEstudioId } : {},
      relations: { plan_estudio: true, asignatura: true },
      order: {
        numero_semestre: 'ASC',
        orden: 'ASC',
        id: 'ASC',
      },
    });
  }

  async findOne(id: number): Promise<PlanAsignatura> {
    const item = await this.planAsignaturaRepository.findOne({
      where: { id },
      relations: { plan_estudio: true, asignatura: true },
    });
    if (!item) {
      throw new NotFoundException(
        `Estructura plan-asignatura con id ${id} no encontrada`,
      );
    }
    return item;
  }

  async create(dto: CreatePlanAsignaturaDto): Promise<PlanAsignatura> {
    const planEstudio = await this.planEstudioRepository.findOne({
      where: { id: dto.plan_estudio_id },
    });
    if (!planEstudio) {
      throw new NotFoundException(
        `Plan de estudios con id ${dto.plan_estudio_id} no encontrado`,
      );
    }

    let asignatura: Asignatura | null = null;
    if (dto.asignatura_id !== undefined && dto.asignatura_id !== null) {
      asignatura = await this.asignaturaRepository.findOne({
        where: { id: dto.asignatura_id },
      });
      if (!asignatura) {
        throw new NotFoundException(
          `Asignatura con id ${dto.asignatura_id} no encontrada`,
        );
      }
    }

    const planAsignatura = this.planAsignaturaRepository.create({
      numero_semestre: dto.numero_semestre,
      tipo: dto.tipo,
      orden: dto.orden ?? 1,
      plan_estudio_id: planEstudio.id,
      plan_estudio: planEstudio,
      asignatura_id: asignatura ? asignatura.id : null,
      asignatura,
    });

    const guardado = await this.planAsignaturaRepository.save(planAsignatura);
    return this.findOne(guardado.id);
  }

  async update(
    id: number,
    dto: UpdatePlanAsignaturaDto,
  ): Promise<PlanAsignatura> {
    const item = await this.findOne(id);

    if (dto.plan_estudio_id !== undefined) {
      const planEstudio = await this.planEstudioRepository.findOne({
        where: { id: dto.plan_estudio_id },
      });
      if (!planEstudio) {
        throw new NotFoundException(
          `Plan de estudios con id ${dto.plan_estudio_id} no encontrado`,
        );
      }
      item.plan_estudio_id = planEstudio.id;
      item.plan_estudio = planEstudio;
    }

    if (dto.asignatura_id !== undefined) {
      if (dto.asignatura_id === null) {
        item.asignatura_id = null;
        item.asignatura = null;
      } else {
        const asignatura = await this.asignaturaRepository.findOne({
          where: { id: dto.asignatura_id },
        });
        if (!asignatura) {
          throw new NotFoundException(
            `Asignatura con id ${dto.asignatura_id} no encontrada`,
          );
        }
        item.asignatura_id = asignatura.id;
        item.asignatura = asignatura;
      }
    }

    if (dto.numero_semestre !== undefined) {
      item.numero_semestre = dto.numero_semestre;
    }
    if (dto.tipo !== undefined) {
      item.tipo = dto.tipo;
    }
    if (dto.orden !== undefined) {
      item.orden = dto.orden;
    }

    await this.planAsignaturaRepository.save(item);
    return this.findOne(id);
  }

  async remove(id: number): Promise<{ message: string; id: number }> {
    const item = await this.findOne(id);
    await this.planAsignaturaRepository.remove(item);
    return {
      message: `Estructura plan-asignatura con id ${id} eliminada correctamente`,
      id,
    };
  }
}
