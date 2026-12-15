import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Facultad } from '../facultades/entities/facultad.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import {
  crearMetricasVacias,
  EstadisticasEstudiantesService,
  MetricasEstudiantes,
} from '../planes-estudio/estadisticas-estudiantes.service';
import { CreateCarreraDto } from './dto/create-carrera.dto';
import { UpdateCarreraDto } from './dto/update-carrera.dto';
import { Carrera } from './entities/carrera.entity';

export type CarreraConEstadisticas = Carrera & MetricasEstudiantes;

@Injectable()
export class CarrerasService {
  constructor(
    @InjectRepository(Carrera)
    private readonly carreraRepository: Repository<Carrera>,
    @InjectRepository(Facultad)
    private readonly facultadRepository: Repository<Facultad>,
    @InjectRepository(PlanEstudio)
    private readonly planEstudioRepository: Repository<PlanEstudio>,
    private readonly estadisticasEstudiantesService: EstadisticasEstudiantesService,
  ) {}

  async findAll(facultadId?: number): Promise<CarreraConEstadisticas[]> {
    const [carreras, resumen] = await Promise.all([
      this.carreraRepository.find({
        where: facultadId !== undefined ? { facultad_id: facultadId } : {},
        relations: { facultad: true },
        order: { id: 'ASC' },
      }),
      this.estadisticasEstudiantesService.calcularResumen(),
    ]);

    return carreras.map((carrera) => {
      const metricas =
        resumen.porCarrera.get(carrera.id) ?? crearMetricasVacias();
      return Object.assign(
        Object.create(Object.getPrototypeOf(carrera)) as Carrera,
        carrera,
        metricas,
      );
    });
  }

  async findOne(id: number): Promise<Carrera> {
    const carrera = await this.carreraRepository.findOne({
      where: { id },
      relations: { facultad: true },
    });
    if (!carrera) {
      throw new NotFoundException(`Carrera con id ${id} no encontrada`);
    }
    return carrera;
  }

  async create(createCarreraDto: CreateCarreraDto): Promise<Carrera> {
    const codigo = createCarreraDto.codigo.trim().toUpperCase();

    const [facultad, existente] = await Promise.all([
      this.facultadRepository.findOne({
        where: { id: createCarreraDto.facultad_id },
      }),
      this.carreraRepository.findOne({ where: { codigo } }),
    ]);

    if (!facultad) {
      throw new NotFoundException(
        `Facultad con id ${createCarreraDto.facultad_id} no encontrada`,
      );
    }
    if (existente) {
      throw new ConflictException(
        `Ya existe una carrera con el código "${codigo}"`,
      );
    }

    const carrera = this.carreraRepository.create({
      codigo,
      nombre: createCarreraDto.nombre.trim(),
      titulo_otorgado: createCarreraDto.titulo_otorgado.trim(),
      duracion_semestres: createCarreraDto.duracion_semestres,
      activo: createCarreraDto.activo ?? true,
      facultad_id: facultad.id,
      facultad,
    });

    const guardada = await this.carreraRepository.save(carrera);
    return this.findOne(guardada.id);
  }

  async update(
    id: number,
    updateCarreraDto: UpdateCarreraDto,
  ): Promise<Carrera> {
    const carrera = await this.findOne(id);

    if (updateCarreraDto.codigo !== undefined) {
      const codigo = updateCarreraDto.codigo.trim().toUpperCase();
      if (codigo !== carrera.codigo) {
        const existente = await this.carreraRepository.findOne({
          where: { codigo },
        });
        if (existente) {
          throw new ConflictException(
            `Ya existe una carrera con el código "${codigo}"`,
          );
        }
      }
      carrera.codigo = codigo;
    }

    if (updateCarreraDto.facultad_id !== undefined) {
      const facultad = await this.facultadRepository.findOne({
        where: { id: updateCarreraDto.facultad_id },
      });
      if (!facultad) {
        throw new NotFoundException(
          `Facultad con id ${updateCarreraDto.facultad_id} no encontrada`,
        );
      }
      carrera.facultad_id = facultad.id;
      carrera.facultad = facultad;
    }

    if (updateCarreraDto.nombre !== undefined) {
      carrera.nombre = updateCarreraDto.nombre.trim();
    }
    if (updateCarreraDto.titulo_otorgado !== undefined) {
      carrera.titulo_otorgado = updateCarreraDto.titulo_otorgado.trim();
    }
    if (updateCarreraDto.duracion_semestres !== undefined) {
      carrera.duracion_semestres = updateCarreraDto.duracion_semestres;
    }
    if (updateCarreraDto.activo !== undefined) {
      carrera.activo = updateCarreraDto.activo;
    }

    await this.carreraRepository.save(carrera);
    return this.findOne(id);
  }

  async remove(id: number): Promise<{ message: string; id: number }> {
    const carrera = await this.findOne(id);
    const planesAsociados = await this.planEstudioRepository.count({
      where: { carrera_id: id },
    });

    if (planesAsociados > 0) {
      throw new ConflictException(
        'No se puede eliminar la carrera porque tiene planes de estudio asociados',
      );
    }

    try {
      await this.carreraRepository.remove(carrera);
    } catch (error) {
      const pgError = error as {
        code?: string;
        driverError?: { code?: string };
      };
      if (pgError.code === '23503' || pgError.driverError?.code === '23503') {
        throw new ConflictException(
          'No se puede eliminar la carrera porque tiene planes de estudio asociados',
        );
      }
      throw error;
    }

    return { message: `Carrera con id ${id} eliminada correctamente`, id };
  }
}
