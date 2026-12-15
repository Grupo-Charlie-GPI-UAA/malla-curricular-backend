import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { UsuariosService } from '../usuarios/usuarios.service';
import {
  isBaseRoleName,
  resolveRolePermissions,
} from './constants/roles.constant';
import type { RolePermissions } from './constants/roles.constant';
import { LoginDto } from './dto/login.dto';
import type { JwtPayload } from './interfaces/jwt-payload.interface';

export interface AuthenticatedUser extends Omit<Usuario, 'password_hash'> {
  rol_nombre: string;
  es_sistema: boolean;
  permisos: RolePermissions;
}

export function buildAuthenticatedUser(usuario: Usuario): AuthenticatedUser {
  const { password_hash: _passwordHash, ...usuarioSinPassword } = usuario;
  const rolNombre = usuario.rol?.nombre?.trim().toUpperCase() ?? '';
  const esSistema =
    typeof usuario.rol?.es_sistema === 'boolean'
      ? usuario.rol.es_sistema
      : isBaseRoleName(rolNombre);
  const permisos = resolveRolePermissions(
    rolNombre,
    usuario.rol?.permisos,
    esSistema,
  );

  const rolSerializado = usuario.rol
    ? Object.assign(Object.create(Object.getPrototypeOf(usuario.rol)), usuario.rol, {
        es_sistema: esSistema,
        permisos,
      })
    : usuario.rol;

  return {
    ...usuarioSinPassword,
    rol: rolSerializado,
    rol_nombre: rolNombre,
    es_sistema: esSistema,
    permisos,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usuariosService: UsuariosService,
    private readonly jwtService: JwtService,
  ) {}

  async login(loginDto: LoginDto): Promise<{
    access_token: string;
    usuario: AuthenticatedUser;
  }> {
    const normalizedEmail = loginDto.email.trim().toLowerCase();
    const usuario =
      await this.usuariosService.findByEmailWithPassword(normalizedEmail);

    if (!usuario || !usuario.password_hash) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    if (!usuario.activo) {
      throw new UnauthorizedException('Usuario inactivo');
    }

    const passwordValido = await bcrypt.compare(
      loginDto.password,
      usuario.password_hash,
    );

    if (!passwordValido) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const authenticatedUser = buildAuthenticatedUser(usuario);

    const payload: JwtPayload = {
      sub: authenticatedUser.id,
      email: authenticatedUser.email,
      rol: authenticatedUser.rol_nombre,
      rol_nombre: authenticatedUser.rol_nombre,
      es_sistema: authenticatedUser.es_sistema,
      permisos: authenticatedUser.permisos,
    };

    const access_token = await this.jwtService.signAsync(payload);

    return {
      access_token,
      usuario: authenticatedUser,
    };
  }

  async getProfile(userId: number): Promise<AuthenticatedUser> {
    const usuario = await this.usuariosService.findOne(userId);
    return buildAuthenticatedUser(usuario);
  }
}
