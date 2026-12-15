import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { RoleName } from '../auth/constants/roles.constant';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Rol } from '../roles/entities/rol.entity';
import { CreateUsuarioDto } from './dto/create-usuario.dto';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';
import { Usuario } from './entities/usuario.entity';

const SALT_ROUNDS = 10;

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuarioRepository: Repository<Usuario>,
    @InjectRepository(Rol)
    private readonly rolRepository: Repository<Rol>,
    @InjectRepository(PlanEstudio)
    private readonly planEstudioRepository: Repository<PlanEstudio>,
  ) {}

  private isSecretaria(
    actor?: Usuario & { rol_nombre?: string },
  ): boolean {
    const roleName =
      actor?.rol_nombre ??
      (typeof actor?.rol === 'string' ? actor.rol : actor?.rol?.nombre);
    return roleName?.trim().toUpperCase() === String(RoleName.SECRETARIA);
  }

  private isAdminRole(rol?: Rol | null): boolean {
    return rol?.nombre?.trim().toUpperCase() === String(RoleName.ADMIN);
  }

  private async resolvePlanEstudio(
    planEstudioId?: number | null,
  ): Promise<PlanEstudio | null> {
    if (planEstudioId === undefined || planEstudioId === null) {
      return null;
    }
    const plan = await this.planEstudioRepository.findOne({
      where: { id: planEstudioId },
      relations: { carrera: { facultad: true } },
    });
    if (!plan) {
      throw new NotFoundException(
        `Plan de estudio con id ${planEstudioId} no encontrado`,
      );
    }
    return plan;
  }

  async findAll(): Promise<Usuario[]> {
    return this.usuarioRepository.find({
      relations: {
        rol: true,
        plan_estudio: { carrera: { facultad: true } },
      },
      order: { id: 'ASC' },
    });
  }

  async findOne(id: number): Promise<Usuario> {
    const usuario = await this.usuarioRepository.findOne({
      where: { id },
      relations: {
        rol: true,
        plan_estudio: { carrera: { facultad: true } },
      },
    });
    if (!usuario) {
      throw new NotFoundException(`Usuario con id ${id} no encontrado`);
    }
    return usuario;
  }

  async findByEmailWithPassword(email: string): Promise<Usuario | null> {
    return this.usuarioRepository
      .createQueryBuilder('usuario')
      .addSelect('usuario.password_hash')
      .leftJoinAndSelect('usuario.rol', 'rol')
      .leftJoinAndSelect('usuario.plan_estudio', 'plan_estudio')
      .leftJoinAndSelect('plan_estudio.carrera', 'carrera')
      .leftJoinAndSelect('carrera.facultad', 'facultad')
      .where('LOWER(usuario.email) = LOWER(:email)', { email: email.trim() })
      .getOne();
  }

  async create(
    createUsuarioDto: CreateUsuarioDto,
    actor?: Usuario,
  ): Promise<Usuario> {
    const email = createUsuarioDto.email.trim().toLowerCase();
    const ci = createUsuarioDto.ci.trim();

    const [rol, existenteEmail, existenteCi] = await Promise.all([
      this.rolRepository.findOne({ where: { id: createUsuarioDto.rol_id } }),
      this.usuarioRepository.findOne({ where: { email } }),
      this.usuarioRepository.findOne({ where: { ci } }),
    ]);

    if (!rol) {
      throw new NotFoundException(
        `Rol con id ${createUsuarioDto.rol_id} no encontrado`,
      );
    }

    if (this.isSecretaria(actor) && this.isAdminRole(rol)) {
      throw new ForbiddenException(
        'El rol SECRETARIA no tiene permisos para crear usuarios con rol ADMIN',
      );
    }

    if (existenteEmail) {
      throw new ConflictException(`Ya existe un usuario con el email "${email}"`);
    }
    if (existenteCi) {
      throw new ConflictException(`Ya existe un usuario con el CI "${ci}"`);
    }

    const planEstudio = await this.resolvePlanEstudio(
      createUsuarioDto.plan_estudio_id,
    );

    const password_hash = await bcrypt.hash(
      createUsuarioDto.password,
      SALT_ROUNDS,
    );

    const usuario = this.usuarioRepository.create({
      nombre_completo: createUsuarioDto.nombre_completo.trim(),
      ci,
      email,
      password_hash,
      activo: createUsuarioDto.activo ?? true,
      rol_id: rol.id,
      rol,
      plan_estudio_id: planEstudio ? planEstudio.id : null,
      plan_estudio: planEstudio,
    });

    const guardado = await this.usuarioRepository.save(usuario);
    return this.findOne(guardado.id);
  }

  async update(
    id: number,
    updateUsuarioDto: UpdateUsuarioDto,
    actor?: Usuario,
  ): Promise<Usuario> {
    const usuario = await this.findOne(id);

    if (this.isSecretaria(actor) && this.isAdminRole(usuario.rol)) {
      throw new ForbiddenException(
        'El rol SECRETARIA no tiene permisos para editar usuarios con rol ADMIN',
      );
    }

    if (updateUsuarioDto.email !== undefined) {
      const email = updateUsuarioDto.email.trim().toLowerCase();
      if (email !== usuario.email) {
        const existenteEmail = await this.usuarioRepository.findOne({
          where: { email },
        });
        if (existenteEmail) {
          throw new ConflictException(
            `Ya existe un usuario con el email "${email}"`,
          );
        }
      }
      usuario.email = email;
    }

    if (updateUsuarioDto.ci !== undefined) {
      const ci = updateUsuarioDto.ci.trim();
      if (ci !== usuario.ci) {
        const existenteCi = await this.usuarioRepository.findOne({
          where: { ci },
        });
        if (existenteCi) {
          throw new ConflictException(`Ya existe un usuario con el CI "${ci}"`);
        }
      }
      usuario.ci = ci;
    }

    if (updateUsuarioDto.rol_id !== undefined) {
      const currentRolId = usuario.rol_id ?? usuario.rol?.id;
      if (this.isSecretaria(actor) && updateUsuarioDto.rol_id !== currentRolId) {
        throw new ForbiddenException(
          'Secretaría no tiene permisos para modificar roles de usuarios',
        );
      }

      if (updateUsuarioDto.rol_id !== currentRolId) {
        const rol = await this.rolRepository.findOne({
          where: { id: updateUsuarioDto.rol_id },
        });
        if (!rol) {
          throw new NotFoundException(
            `Rol con id ${updateUsuarioDto.rol_id} no encontrado`,
          );
        }
        usuario.rol_id = rol.id;
        usuario.rol = rol;
      }
    }

    if (updateUsuarioDto.plan_estudio_id !== undefined) {
      if (updateUsuarioDto.plan_estudio_id === null) {
        usuario.plan_estudio_id = null;
        usuario.plan_estudio = null;
      } else {
        const plan = await this.resolvePlanEstudio(
          updateUsuarioDto.plan_estudio_id,
        );
        usuario.plan_estudio_id = plan!.id;
        usuario.plan_estudio = plan;
      }
    }

    if (updateUsuarioDto.nombre_completo !== undefined) {
      usuario.nombre_completo = updateUsuarioDto.nombre_completo.trim();
    }

    if (updateUsuarioDto.activo !== undefined) {
      usuario.activo = updateUsuarioDto.activo;
    }

    if (updateUsuarioDto.password !== undefined) {
      usuario.password_hash = await bcrypt.hash(
        updateUsuarioDto.password,
        SALT_ROUNDS,
      );
    }

    await this.usuarioRepository.save(usuario);
    return this.findOne(id);
  }

  async remove(
    id: number,
    actor?: Usuario,
  ): Promise<{ message: string; id: number }> {
    if (this.isSecretaria(actor)) {
      throw new ForbiddenException(
        'El rol SECRETARIA no tiene permisos para eliminar usuarios',
      );
    }

    const usuario = await this.findOne(id);
    await this.usuarioRepository.remove(usuario);
    return { message: `Usuario con id ${id} eliminado correctamente`, id };
  }
}
