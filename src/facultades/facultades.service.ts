import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateFacultadDto } from './dto/create-facultad.dto';
import { UpdateFacultadDto } from './dto/update-facultad.dto';
import { Facultad } from './entities/facultad.entity';

@Injectable()
export class FacultadesService {
  constructor(
    @InjectRepository(Facultad)
    private readonly facultadRepository: Repository<Facultad>,
  ) {}

  async findAll(): Promise<Facultad[]> {
    return this.facultadRepository.find({ order: { id: 'ASC' } });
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
