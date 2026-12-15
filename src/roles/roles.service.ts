import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  DEFAULT_EMPTY_PERMISSIONS,
  PERMISSION_MODULES,
  READ_ONLY_CUSTOM_MODULES,
  VALID_PERMISSION_LEVELS,
  VALID_READ_ONLY_LEVELS,
} from '../auth/constants/roles.constant';
import type {
  PermissionLevel,
  PermissionModuleKey,
  RolePermissions,
} from '../auth/constants/roles.constant';
import { CreateRolDto } from './dto/create-rol.dto';
import { UpdateRolDto } from './dto/update-rol.dto';
import { Rol } from './entities/rol.entity';

const SYSTEM_ROLE_PROTECTED_MESSAGE =
  'Los roles preestablecidos del sistema están protegidos y no pueden modificarse ni eliminarse';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Rol)
    private readonly rolRepository: Repository<Rol>,
  ) {}

  private normalizeCustomPermissions(
    input?: Partial<Record<string, unknown>> | null,
    base?: RolePermissions | null,
  ): RolePermissions {
    const result: RolePermissions = base
      ? { ...DEFAULT_EMPTY_PERMISSIONS, ...base }
      : { ...DEFAULT_EMPTY_PERMISSIONS };

    if (!input) {
      return result;
    }

    const inputRecord = input as Record<string, unknown>;
    const allowedKeys = new Set<string>(PERMISSION_MODULES);

    for (const key of Object.keys(inputRecord)) {
      if (!allowedKeys.has(key)) {
        throw new BadRequestException(
          `Módulo de permiso desconocido: "${key}"`,
        );
      }
    }

    for (const mod of PERMISSION_MODULES) {
      const rawValue = inputRecord[mod];
      if (rawValue === undefined) {
        continue;
      }

      if (typeof rawValue !== 'string') {
        throw new BadRequestException(
          `El permiso para el módulo "${mod}" debe ser una cadena válida`,
        );
      }

      const normalized = rawValue.trim().toUpperCase() as PermissionLevel;

      if (READ_ONLY_CUSTOM_MODULES.has(mod)) {
        if (
          !(VALID_READ_ONLY_LEVELS as readonly string[]).includes(normalized)
        ) {
          throw new BadRequestException(
            `El módulo "${mod}" solo acepta permisos "NONE" o "READ" en roles personalizados`,
          );
        }
      } else if (
        !(VALID_PERMISSION_LEVELS as readonly string[]).includes(normalized)
      ) {
        throw new BadRequestException(
          `El permiso "${rawValue}" no es válido para el módulo "${mod}". Valores permitidos: NONE, READ, WRITE`,
        );
      }

      result[mod as PermissionModuleKey] = normalized;
    }

    // Garantizar que malla_dinamica e informes nunca queden en WRITE en roles personalizados
    for (const readOnlyMod of READ_ONLY_CUSTOM_MODULES) {
      if (result[readOnlyMod] === 'WRITE') {
        result[readOnlyMod] = 'READ';
      }
    }

    return result;
  }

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

    const permisos = this.normalizeCustomPermissions(
      createRolDto.permisos as Partial<Record<string, unknown>> | undefined,
    );

    const rol = this.rolRepository.create({
      nombre,
      descripcion: createRolDto.descripcion ?? null,
      activo: createRolDto.activo ?? true,
      es_sistema: false,
      permisos,
    });
    return this.rolRepository.save(rol);
  }

  async update(id: number, updateRolDto: UpdateRolDto): Promise<Rol> {
    const rol = await this.findOne(id);

    if (rol.es_sistema === true) {
      throw new ConflictException(SYSTEM_ROLE_PROTECTED_MESSAGE);
    }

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

    if (updateRolDto.permisos !== undefined) {
      rol.permisos = this.normalizeCustomPermissions(
        updateRolDto.permisos as Partial<Record<string, unknown>>,
        rol.permisos,
      );
    } else if (!rol.permisos) {
      rol.permisos = { ...DEFAULT_EMPTY_PERMISSIONS };
    }

    return this.rolRepository.save(rol);
  }

  async remove(id: number): Promise<{ message: string; id: number }> {
    const rol = await this.findOne(id);

    if (rol.es_sistema === true) {
      throw new ConflictException(SYSTEM_ROLE_PROTECTED_MESSAGE);
    }

    await this.rolRepository.remove(rol);
    return { message: `Rol con id ${id} eliminado correctamente`, id };
  }
}
