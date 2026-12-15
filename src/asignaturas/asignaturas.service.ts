import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateAsignaturaDto } from './dto/create-asignatura.dto';
import { UpdateAsignaturaDto } from './dto/update-asignatura.dto';
import { Asignatura } from './entities/asignatura.entity';
import {
  EstadoHistorial,
  HistorialAcademico,
} from '../historial-academico/entities/historial-academico.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';

export type AsignaturaConEstadisticas = Asignatura & {
  alumnos_cursando: number;
  alumnos_aprobados: number;
};

@Injectable()
export class AsignaturasService {
  constructor(
    @InjectRepository(Asignatura)
    private readonly asignaturaRepository: Repository<Asignatura>,
    @InjectRepository(PlanAsignatura)
    private readonly planAsignaturaRepository: Repository<PlanAsignatura>,
    @InjectRepository(HistorialAcademico)
    private readonly historialRepository: Repository<HistorialAcademico>,
  ) { }

  async findAll(): Promise<AsignaturaConEstadisticas[]> {
    const [asignaturas, conteosCursando, conteosAprobados] = await Promise.all([
      this.asignaturaRepository.find({ order: { id: 'ASC' } }),
      this.historialRepository
        .createQueryBuilder('h')
        .select('h.asignatura_id', 'asignatura_id')
        .addSelect('COUNT(DISTINCT h.usuario_id)', 'total')
        .where('h.estado = :estado', { estado: EstadoHistorial.EN_CURSO })
        .groupBy('h.asignatura_id')
        .getRawMany<{ asignatura_id: string | number; total: string | number }>(),
      this.historialRepository
        .createQueryBuilder('h')
        .select('h.asignatura_id', 'asignatura_id')
        .addSelect('COUNT(DISTINCT h.usuario_id)', 'total')
        .where('h.estado IN (:...estados)', {
          estados: [EstadoHistorial.APROBADO, EstadoHistorial.CONVALIDADO],
        })
        .groupBy('h.asignatura_id')
        .getRawMany<{ asignatura_id: string | number; total: string | number }>(),
    ]);

    const cursandoPorAsignatura = new Map<number, number>();
    for (const row of conteosCursando) {
      cursandoPorAsignatura.set(
        Number(row.asignatura_id),
        Number(row.total) || 0,
      );
    }

    const aprobadosPorAsignatura = new Map<number, number>();
    for (const row of conteosAprobados) {
      aprobadosPorAsignatura.set(
        Number(row.asignatura_id),
        Number(row.total) || 0,
      );
    }

    return asignaturas.map((asignatura) =>
      Object.assign(
        Object.create(Object.getPrototypeOf(asignatura)) as Asignatura,
        asignatura,
        {
          alumnos_cursando: cursandoPorAsignatura.get(asignatura.id) ?? 0,
          alumnos_aprobados: aprobadosPorAsignatura.get(asignatura.id) ?? 0,
        },
      ),
    );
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
    if (
      createAsignaturaDto.creditos !==
      createAsignaturaDto.horas_teoricas + createAsignaturaDto.horas_practicas
    ) {
      throw new BadRequestException(
        'El total de créditos debe ser igual a la suma de créditos presenciales y créditos de práctica',
      );
    }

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

    const horasTeoricas =
      updateAsignaturaDto.horas_teoricas ?? asignatura.horas_teoricas;
    const horasPracticas =
      updateAsignaturaDto.horas_practicas ?? asignatura.horas_practicas;
    const sumaCreditos = horasTeoricas + horasPracticas;

    if (updateAsignaturaDto.creditos !== undefined) {
      if (updateAsignaturaDto.creditos !== sumaCreditos) {
        throw new BadRequestException(
          'El total de créditos debe ser igual a la suma de créditos presenciales y créditos de práctica',
        );
      }
      asignatura.creditos = updateAsignaturaDto.creditos;
    } else if (
      updateAsignaturaDto.horas_teoricas !== undefined ||
      updateAsignaturaDto.horas_practicas !== undefined
    ) {
      asignatura.creditos = sumaCreditos;
    }

    if (updateAsignaturaDto.nombre !== undefined) {
      asignatura.nombre = updateAsignaturaDto.nombre.trim();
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
