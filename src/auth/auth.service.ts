import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { UsuariosService } from '../usuarios/usuarios.service';
import { LoginDto } from './dto/login.dto';
import type { JwtPayload } from './interfaces/jwt-payload.interface';

@Injectable()
export class AuthService {
  constructor(
    private readonly usuariosService: UsuariosService,
    private readonly jwtService: JwtService,
  ) {}

  async login(loginDto: LoginDto): Promise<{
    access_token: string;
    usuario: Omit<Usuario, 'password_hash'>;
  }> {
    const usuario = await this.usuariosService.findByEmailWithPassword(
      loginDto.email,
    );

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

    const payload: JwtPayload = {
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.rol.nombre,
    };

    const access_token = await this.jwtService.signAsync(payload);

    const { password_hash: _passwordHash, ...usuarioSinPassword } = usuario;

    return {
      access_token,
      usuario: usuarioSinPassword,
    };
  }

  async getProfile(userId: number): Promise<Usuario> {
    return this.usuariosService.findOne(userId);
  }
}
