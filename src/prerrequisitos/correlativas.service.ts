import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { generaCiclo } from './correlativas-grafo';
import { CreateCorrelativaDto } from './dto/create-correlativa.dto';
import { UpdateCorrelativaDto } from './dto/update-correlativa.dto';
import { Correlativa } from './entities/correlativa.entity';

@Injectable()
export class CorrelativasService {
  constructor(
    @InjectRepository(Correlativa)
    private readonly correlativaRepository: Repository<Correlativa>,
    @InjectRepository(PlanAsignatura)
    private readonly planAsignaturaRepository: Repository<PlanAsignatura>,
  ) {}

  async findAll(
    planEstudioId?: number,
    planAsignaturaId?: number,
  ): Promise<Correlativa[]> {
    return this.correlativaRepository.find({
      where: {
        ...(planAsignaturaId !== undefined
          ? { plan_asignatura_id: planAsignaturaId }
          : {}),
        ...(planEstudioId !== undefined
          ? { plan_asignatura: { plan_estudio_id: planEstudioId } }
          : {}),
      },
      relations: { plan_asignatura: true, requisito: true },
      order: {
        plan_asignatura: { numero_semestre: 'ASC', orden: 'ASC' },
        id: 'ASC',
      },
    });
  }

  async findOne(id: number): Promise<Correlativa> {
    const correlativa = await this.correlativaRepository.findOne({
      where: { id },
      relations: { plan_asignatura: true, requisito: true },
    });
    if (!correlativa) {
      throw new NotFoundException(`Correlativa con id ${id} no encontrada`);
    }
    return correlativa;
  }

  async create(dto: CreateCorrelativaDto): Promise<Correlativa> {
    await this.validar(dto.plan_asignatura_id, dto.requisito_plan_asignatura_id);

    const guardada = await this.correlativaRepository.save(
      this.correlativaRepository.create({
        plan_asignatura_id: dto.plan_asignatura_id,
        requisito_plan_asignatura_id: dto.requisito_plan_asignatura_id,
      }),
    );
    return this.findOne(guardada.id);
  }

  async update(id: number, dto: UpdateCorrelativaDto): Promise<Correlativa> {
    const correlativa = await this.findOne(id);
    const materiaId = dto.plan_asignatura_id ?? correlativa.plan_asignatura_id;
    const requisitoId =
      dto.requisito_plan_asignatura_id ??
      correlativa.requisito_plan_asignatura_id;

    await this.validar(materiaId, requisitoId, id);

    await this.correlativaRepository.update(id, {
      plan_asignatura_id: materiaId,
      requisito_plan_asignatura_id: requisitoId,
    });
    return this.findOne(id);
  }

  async remove(id: number): Promise<{ message: string; id: number }> {
    const correlativa = await this.findOne(id);
    await this.correlativaRepository.remove(correlativa);
    return { message: `Correlativa con id ${id} eliminada correctamente`, id };
  }

  /**
   * Reglas de negocio de una correlativa. `excluirId` es la correlativa que se
   * está editando, para no compararla consigo misma.
   */
  private async validar(
    materiaId: number,
    requisitoId: number,
    excluirId?: number,
  ): Promise<void> {
    if (materiaId === requisitoId) {
      throw new BadRequestException(
        'Una materia no puede ser correlativa de sí misma',
      );
    }

    const materia = await this.buscarPlanAsignatura(materiaId, 'La materia');
    const requisito = await this.buscarPlanAsignatura(
      requisitoId,
      'La materia requisito',
    );

    if (materia.plan_estudio_id !== requisito.plan_estudio_id) {
      throw new BadRequestException(
        'La materia y su requisito deben pertenecer al mismo plan de estudios',
      );
    }

    if (materia.asignatura_id === null || requisito.asignatura_id === null) {
      throw new BadRequestException(
        'No se pueden definir correlativas sobre un espacio optativo sin asignatura asignada',
      );
    }

    const duplicada = await this.correlativaRepository.findOne({
      where: {
        plan_asignatura_id: materiaId,
        requisito_plan_asignatura_id: requisitoId,
        ...(excluirId !== undefined ? { id: Not(excluirId) } : {}),
      },
    });
    if (duplicada) {
      throw new ConflictException(
        `"${this.nombreMateria(materia)}" ya tiene como correlativa a "${this.nombreMateria(requisito)}"`,
      );
    }

    const correlativasDelPlan = await this.correlativaRepository.find({
      where: { plan_asignatura: { plan_estudio_id: materia.plan_estudio_id } },
    });
    const aristas = correlativasDelPlan.filter((c) => c.id !== excluirId);
    if (generaCiclo(aristas, materiaId, requisitoId)) {
      throw new ConflictException(
        `No se puede guardar: "${this.nombreMateria(requisito)}" ya exige (directa o indirectamente) a "${this.nombreMateria(materia)}", y se formaría un ciclo de correlativas`,
      );
    }
  }

  private async buscarPlanAsignatura(
    id: number,
    etiqueta: string,
  ): Promise<PlanAsignatura> {
    const planAsignatura = await this.planAsignaturaRepository.findOne({
      where: { id },
    });
    if (!planAsignatura) {
      throw new NotFoundException(
        `${etiqueta} (plan-asignatura con id ${id}) no existe`,
      );
    }
    return planAsignatura;
  }

  private nombreMateria(planAsignatura: PlanAsignatura): string {
    const asignatura = planAsignatura.asignatura;
    return asignatura
      ? `${asignatura.codigo} - ${asignatura.nombre}`
      : `Espacio optativo (semestre ${planAsignatura.numero_semestre})`;
  }
}
