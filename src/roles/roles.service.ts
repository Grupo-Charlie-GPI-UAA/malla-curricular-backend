import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateRolDto } from './dto/create-rol.dto';
import { UpdateRolDto } from './dto/update-rol.dto';
import { Rol } from './entities/rol.entity';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Rol)
    private readonly rolRepository: Repository<Rol>,
  ) {}

  async findAll(): Promise<Rol[]> {
    return this.rolRepository.find({ order: { id: 'ASC' } });
  }

  async findOne(id: number): Promise<Rol> {
    const rol = await this.rolRepository.findOne({ where: { id } });
    if (!rol) {
      throw new NotFoundException(`Rol con id ${id} no encontrado`);
    }
    return rol;
  }

  async create(createRolDto: CreateRolDto): Promise<Rol> {
    const nombre = createRolDto.nombre.trim().toUpperCase();
    const existente = await this.rolRepository.findOne({ where: { nombre } });
    if (existente) {
      throw new ConflictException(`Ya existe un rol con el nombre "${nombre}"`);
    }

    const rol = this.rolRepository.create({
      nombre,
      descripcion: createRolDto.descripcion ?? null,
      activo: createRolDto.activo ?? true,
    });
    return this.rolRepository.save(rol);
  }

  async update(id: number, updateRolDto: UpdateRolDto): Promise<Rol> {
    const rol = await this.findOne(id);

    if (updateRolDto.nombre !== undefined) {
      const nombre = updateRolDto.nombre.trim().toUpperCase();
      if (nombre !== rol.nombre) {
        const existente = await this.rolRepository.findOne({
          where: { nombre },
        });
        if (existente) {
          throw new ConflictException(
            `Ya existe un rol con el nombre "${nombre}"`,
          );
        }
      }
      rol.nombre = nombre;
    }

    if (updateRolDto.descripcion !== undefined) {
      rol.descripcion = updateRolDto.descripcion;
    }

    if (updateRolDto.activo !== undefined) {
      rol.activo = updateRolDto.activo;
    }

    return this.rolRepository.save(rol);
  }

  async remove(id: number): Promise<{ message: string; id: number }> {
    const rol = await this.findOne(id);
    await this.rolRepository.remove(rol);
    return { message: `Rol con id ${id} eliminado correctamente`, id };
  }
}
