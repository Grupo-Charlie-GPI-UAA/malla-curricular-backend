import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Carrera } from '../carreras/entities/carrera.entity';
import { CreatePlanEstudioDto } from './dto/create-plan-estudio.dto';
import { UpdatePlanEstudioDto } from './dto/update-plan-estudio.dto';
import { PlanEstudio } from './entities/plan-estudio.entity';
import {
  crearMetricasVacias,
  EstadisticasEstudiantesService,
  MetricasEstudiantes,
} from './estadisticas-estudiantes.service';

export type PlanEstudioConEstadisticas = PlanEstudio & MetricasEstudiantes;

@Injectable()
export class PlanesEstudioService {
  constructor(
    @InjectRepository(PlanEstudio)
    private readonly planEstudioRepository: Repository<PlanEstudio>,
    @InjectRepository(Carrera)
    private readonly carreraRepository: Repository<Carrera>,
    private readonly estadisticasEstudiantesService: EstadisticasEstudiantesService,
  ) {}

  async findAll(carreraId?: number): Promise<PlanEstudioConEstadisticas[]> {
    const [planes, resumen] = await Promise.all([
      this.planEstudioRepository.find({
        where: carreraId !== undefined ? { carrera_id: carreraId } : {},
        relations: { carrera: true },
        order: { id: 'ASC' },
      }),
      this.estadisticasEstudiantesService.calcularResumen(),
    ]);

    return planes.map((plan) => {
      const metricas = resumen.porPlan.get(plan.id) ?? crearMetricasVacias();
      return Object.assign(
        Object.create(Object.getPrototypeOf(plan)) as PlanEstudio,
        plan,
        metricas,
      );
    });
  }

  async findOne(id: number): Promise<PlanEstudio> {
    const plan = await this.planEstudioRepository.findOne({
      where: { id },
      relations: { carrera: true },
    });
    if (!plan) {
      throw new NotFoundException(`Plan de estudios con id ${id} no encontrado`);
    }
    return plan;
  }

  async create(createPlanDto: CreatePlanEstudioDto): Promise<PlanEstudio> {
    const carrera = await this.carreraRepository.findOne({
      where: { id: createPlanDto.carrera_id },
    });
    if (!carrera) {
      throw new NotFoundException(
        `Carrera con id ${createPlanDto.carrera_id} no encontrada`,
      );
    }

    const plan = this.planEstudioRepository.create({
      codigo_resolucion: createPlanDto.codigo_resolucion.trim(),
      anio_vigencia: createPlanDto.anio_vigencia,
      nombre_plan: createPlanDto.nombre_plan.trim(),
      total_creditos: createPlanDto.total_creditos,
      vigente: createPlanDto.vigente ?? true,
      carrera_id: carrera.id,
      carrera,
    });

    const guardado = await this.planEstudioRepository.save(plan);
    return this.findOne(guardado.id);
  }

  async update(
    id: number,
    updatePlanDto: UpdatePlanEstudioDto,
  ): Promise<PlanEstudio> {
    const plan = await this.findOne(id);

    if (updatePlanDto.carrera_id !== undefined) {
      const carrera = await this.carreraRepository.findOne({
        where: { id: updatePlanDto.carrera_id },
      });
      if (!carrera) {
        throw new NotFoundException(
          `Carrera con id ${updatePlanDto.carrera_id} no encontrada`,
        );
      }
      plan.carrera_id = carrera.id;
      plan.carrera = carrera;
    }

    if (updatePlanDto.codigo_resolucion !== undefined) {
      plan.codigo_resolucion = updatePlanDto.codigo_resolucion.trim();
    }
    if (updatePlanDto.anio_vigencia !== undefined) {
      plan.anio_vigencia = updatePlanDto.anio_vigencia;
    }
    if (updatePlanDto.nombre_plan !== undefined) {
      plan.nombre_plan = updatePlanDto.nombre_plan.trim();
    }
    if (updatePlanDto.total_creditos !== undefined) {
      plan.total_creditos = updatePlanDto.total_creditos;
    }
    if (updatePlanDto.vigente !== undefined) {
      plan.vigente = updatePlanDto.vigente;
    }

    await this.planEstudioRepository.save(plan);
    return this.findOne(id);
  }

  async remove(id: number): Promise<{ message: string; id: number }> {
    const plan = await this.findOne(id);
    await this.planEstudioRepository.remove(plan);
    return {
      message: `Plan de estudios con id ${id} eliminado correctamente`,
      id,
    };
  }
}
