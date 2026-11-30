import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateAsignaturaDto } from './dto/create-asignatura.dto';
import { UpdateAsignaturaDto } from './dto/update-asignatura.dto';
import { Asignatura } from './entities/asignatura.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';

@Injectable()
export class AsignaturasService {
  constructor(
    @InjectRepository(Asignatura)
    private readonly asignaturaRepository: Repository<Asignatura>,
    @InjectRepository(PlanAsignatura)
    private readonly planAsignaturaRepository: Repository<PlanAsignatura>,
  ) { }

  async findAll(): Promise<Asignatura[]> {
    return this.asignaturaRepository.find({ order: { id: 'ASC' } });
  }

  async findOne(id: number): Promise<Asignatura> {
    const asignatura = await this.asignaturaRepository.findOne({
      where: { id },
    });
    if (!asignatura) {
      throw new NotFoundException(`Asignatura con id ${id} no encontrada`);
    }
    return asignatura;
  }

  async create(createAsignaturaDto: CreateAsignaturaDto): Promise<Asignatura> {
    const codigo = createAsignaturaDto.codigo.trim().toUpperCase();
    const existente = await this.asignaturaRepository.findOne({
      where: { codigo },
    });
    if (existente) {
      throw new ConflictException(
        `Ya existe una asignatura con el código "${codigo}"`,
      );
    }

    const asignatura = this.asignaturaRepository.create({
      codigo,
      nombre: createAsignaturaDto.nombre.trim(),
      creditos: createAsignaturaDto.creditos,
      horas_teoricas: createAsignaturaDto.horas_teoricas,
      horas_practicas: createAsignaturaDto.horas_practicas,
      activo: createAsignaturaDto.activo ?? true,
    });
    return this.asignaturaRepository.save(asignatura);
  }

  async update(
    id: number,
    updateAsignaturaDto: UpdateAsignaturaDto,
  ): Promise<Asignatura> {
    const asignatura = await this.findOne(id);

    if (updateAsignaturaDto.codigo !== undefined) {
      const codigo = updateAsignaturaDto.codigo.trim().toUpperCase();
      if (codigo !== asignatura.codigo) {
        const existente = await this.asignaturaRepository.findOne({
          where: { codigo },
        });
        if (existente) {
          throw new ConflictException(
            `Ya existe una asignatura con el código "${codigo}"`,
          );
        }
      }
      asignatura.codigo = codigo;
    }

    if (updateAsignaturaDto.nombre !== undefined) {
      asignatura.nombre = updateAsignaturaDto.nombre.trim();
    }
    if (updateAsignaturaDto.creditos !== undefined) {
      asignatura.creditos = updateAsignaturaDto.creditos;
    }
    if (updateAsignaturaDto.horas_teoricas !== undefined) {
      asignatura.horas_teoricas = updateAsignaturaDto.horas_teoricas;
    }
    if (updateAsignaturaDto.horas_practicas !== undefined) {
      asignatura.horas_practicas = updateAsignaturaDto.horas_practicas;
    }
    if (updateAsignaturaDto.activo !== undefined) {
      asignatura.activo = updateAsignaturaDto.activo;
    }

    return this.asignaturaRepository.save(asignatura);
  }

  async remove(id: number): Promise<{ message: string; id: number }> {
    const asignatura = await this.findOne(id);
    const referencias = await this.planAsignaturaRepository.count({
      where: {
        asignatura: {
          id: id,
        },
      },
    });

    if (referencias > 0) {
      throw new ConflictException(
        'No se puede eliminar: la asignatura está asociada a un plan de estudio',
      );
    }
    try {
      await this.asignaturaRepository.remove(asignatura);
    } catch (error) {
      if ((error as { code?: string }).code === '23503') {
        throw new ConflictException(
          'No se puede eliminar: la asignatura está asociada a un plan de estudio',
        );
      }
      throw error;
    }
    return { message: `Asignatura con id ${id} eliminada correctamente`, id: Number(id), };
  }
}
