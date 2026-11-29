import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      user?: { rol?: { nombre?: string } | string };
    }>();

    const userRole =
      typeof request.user?.rol === 'string'
        ? request.user.rol
        : request.user?.rol?.nombre;

    if (!userRole) {
      throw new ForbiddenException(
        'Acceso denegado: no se encontró el rol del usuario autenticado',
      );
    }

    const normalizedUserRole = userRole.trim().toUpperCase();
    const hasPermission = requiredRoles.some(
      (role) => role.trim().toUpperCase() === normalizedUserRole,
    );

    if (!hasPermission) {
      throw new ForbiddenException(
        `Acceso denegado: el rol "${normalizedUserRole}" no tiene permisos para realizar esta acción`,
      );
    }

    return true;
  }
}
