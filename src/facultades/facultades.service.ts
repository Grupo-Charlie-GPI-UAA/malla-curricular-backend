import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Carrera } from '../carreras/entities/carrera.entity';
import {
  EstadoHistorial,
  HistorialAcademico,
} from '../historial-academico/entities/historial-academico.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { CreateFacultadDto } from './dto/create-facultad.dto';
import { UpdateFacultadDto } from './dto/update-facultad.dto';
import { Facultad } from './entities/facultad.entity';

export type FacultadConEstadisticas = Facultad & { alumnos_cursando: number };

@Injectable()
export class FacultadesService {
  constructor(
    @InjectRepository(Facultad)
    private readonly facultadRepository: Repository<Facultad>,
    @InjectRepository(HistorialAcademico)
    private readonly historialRepository: Repository<HistorialAcademico>,
  ) {}

  async findAll(): Promise<FacultadConEstadisticas[]> {
    const [facultades, conteos] = await Promise.all([
      this.facultadRepository.find({ order: { id: 'ASC' } }),
      this.historialRepository
        .createQueryBuilder('h')
        .innerJoin(
          PlanAsignatura,
          'pa',
          'pa.asignatura_id = h.asignatura_id AND (h.plan_estudio_id IS NULL OR h.plan_estudio_id = pa.plan_estudio_id)',
        )
        .innerJoin(PlanEstudio, 'pe', 'pe.id = pa.plan_estudio_id')
        .innerJoin(Carrera, 'c', 'c.id = pe.carrera_id')
        .select('c.facultad_id', 'facultad_id')
        .addSelect('COUNT(DISTINCT h.usuario_id)', 'total')
        .where('h.estado = :estado', { estado: EstadoHistorial.EN_CURSO })
        .groupBy('c.facultad_id')
        .getRawMany<{ facultad_id: string | number; total: string | number }>(),
    ]);

    const conteoPorFacultad = new Map<number, number>();
    for (const row of conteos) {
      conteoPorFacultad.set(Number(row.facultad_id), Number(row.total) || 0);
    }

    return facultades.map((facultad) =>
      Object.assign(
        Object.create(Object.getPrototypeOf(facultad)) as Facultad,
        facultad,
        { alumnos_cursando: conteoPorFacultad.get(facultad.id) ?? 0 },
      ),
    );
  }

  async findOne(id: number): Promise<Facultad> {
    const facultad = await this.facultadRepository.findOne({ where: { id } });
    if (!facultad) {
      throw new NotFoundException(`Facultad con id ${id} no encontrada`);
    }
    return facultad;
  }

  async create(createFacultadDto: CreateFacultadDto): Promise<Facultad> {
    const codigo = createFacultadDto.codigo.trim().toUpperCase();
    const existente = await this.facultadRepository.findOne({
      where: { codigo },
    });
    if (existente) {
      throw new ConflictException(
        `Ya existe una facultad con el código "${codigo}"`,
      );
    }

    const facultad = this.facultadRepository.create({
      codigo,
      nombre: createFacultadDto.nombre.trim(),
      activo: createFacultadDto.activo ?? true,
    });
    return this.facultadRepository.save(facultad);
  }

  async update(
    id: number,
    updateFacultadDto: UpdateFacultadDto,
  ): Promise<Facultad> {
    const facultad = await this.findOne(id);

    if (updateFacultadDto.codigo !== undefined) {
      const codigo = updateFacultadDto.codigo.trim().toUpperCase();
      if (codigo !== facultad.codigo) {
        const existente = await this.facultadRepository.findOne({
          where: { codigo },
        });
        if (existente) {
          throw new ConflictException(
            `Ya existe una facultad con el código "${codigo}"`,
          );
        }
      }
      facultad.codigo = codigo;
    }

    if (updateFacultadDto.nombre !== undefined) {
      facultad.nombre = updateFacultadDto.nombre.trim();
    }

    if (updateFacultadDto.activo !== undefined) {
      facultad.activo = updateFacultadDto.activo;
    }

    return this.facultadRepository.save(facultad);
  }

  async remove(id: number): Promise<{ message: string; id: number }> {
    const facultad = await this.findOne(id);
    await this.facultadRepository.remove(facultad);
    return { message: `Facultad con id ${id} eliminada correctamente`, id };
  }
}
