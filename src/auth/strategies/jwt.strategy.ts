import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsuariosService } from '../../usuarios/usuarios.service';
import { buildAuthenticatedUser } from '../auth.service';
import type { AuthenticatedUser } from '../auth.service';
import type { JwtPayload } from '../interfaces/jwt-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly usuariosService: UsuariosService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    try {
      const usuario = await this.usuariosService.findOne(payload.sub);
      if (!usuario.activo) {
        throw new UnauthorizedException('Usuario inactivo');
      }
      return buildAuthenticatedUser(usuario);
    } catch {
      throw new UnauthorizedException('Token inválido o usuario no encontrado');
    }
  }
}
