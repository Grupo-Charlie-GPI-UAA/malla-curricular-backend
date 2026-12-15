import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  isBaseRoleName,
  resolveRolePermissions,
  RoleName,
} from '../constants/roles.constant';
import type {
  ModuleKey,
  PermissionLevel,
  RolePermissions,
} from '../constants/roles.constant';
import { MODULE_KEY } from '../decorators/require-module.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';

const WRITE_HTTP_METHODS = new Set(['GET', 'POST', 'PATCH', 'PUT', 'DELETE']);

interface GuardUser {
  id?: number;
  rol_nombre?: string;
  es_sistema?: boolean;
  permisos?: Partial<RolePermissions> | null;
  rol?:
    | {
        nombre?: string;
        es_sistema?: boolean;
        permisos?: Partial<RolePermissions> | null;
      }
    | string;
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    const requiredModule = this.reflector.getAllAndOverride<ModuleKey>(
      MODULE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (
      (!requiredRoles || requiredRoles.length === 0) &&
      requiredModule === undefined
    ) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      user?: GuardUser;
      method?: string;
      url?: string;
      originalUrl?: string;
    }>();

    const user = request.user;
    const rawRoleName =
      user?.rol_nombre ??
      (typeof user?.rol === 'string' ? user.rol : user?.rol?.nombre);

    if (!rawRoleName) {
      throw new ForbiddenException(
        'Acceso denegado: no se encontró el rol del usuario autenticado',
      );
    }

    const normalizedUserRole = rawRoleName.trim().toUpperCase();
    const httpMethod = (request.method ?? 'GET').toUpperCase();
    const requestPath = (request.originalUrl ?? request.url ?? '').split(
      '?',
    )[0];
    const isSimularEndpoint =
      requiredModule === 'malla_dinamica' &&
      httpMethod === 'POST' &&
      (requestPath.includes('/simular') ||
        context.getHandler()?.name === 'simular');

    // Módulo /api/roles: exclusivo de ADMIN (ningún rol dinámico ni otro rol base puede acceder)
    if (requiredModule === 'roles') {
      if (normalizedUserRole !== String(RoleName.ADMIN)) {
        throw new ForbiddenException(
          'Acceso denegado: solo el rol ADMIN puede administrar roles',
        );
      }
      return true;
    }

    const esSistema =
      typeof user?.es_sistema === 'boolean'
        ? user.es_sistema
        : typeof user?.rol === 'object' &&
            typeof user.rol?.es_sistema === 'boolean'
          ? user.rol.es_sistema
          : isBaseRoleName(normalizedUserRole);

    const rawPermisos =
      user?.permisos ??
      (typeof user?.rol === 'object' ? user.rol?.permisos : undefined);

    if (esSistema) {
      if (requiredRoles && requiredRoles.length > 0) {
        const hasRole = requiredRoles.some(
          (role) => role.trim().toUpperCase() === normalizedUserRole,
        );
        if (!hasRole) {
          throw new ForbiddenException(
            `Acceso denegado: el rol "${normalizedUserRole}" no tiene permisos para realizar esta acción`,
          );
        }
      }

      if (requiredModule) {
        const permisos = resolveRolePermissions(
          normalizedUserRole,
          rawPermisos,
          true,
        );
        const level = permisos[requiredModule] ?? 'NONE';
        this.assertPermissionAllowsMethod(
          level,
          httpMethod,
          requiredModule,
          isSimularEndpoint,
          normalizedUserRole,
        );
      }

      return true;
    }

    // Roles dinámicos (es_sistema === false)
    if (!requiredModule) {
      if (requiredRoles && requiredRoles.length > 0) {
        const hasRole = requiredRoles.some(
          (role) => role.trim().toUpperCase() === normalizedUserRole,
        );
        if (!hasRole) {
          throw new ForbiddenException(
            `Acceso denegado: el rol "${normalizedUserRole}" no tiene permisos para realizar esta acción`,
          );
        }
      }
      return true;
    }

    const permisos = resolveRolePermissions(
      normalizedUserRole,
      rawPermisos,
      false,
    );
    const level = permisos[requiredModule] ?? 'NONE';
    this.assertPermissionAllowsMethod(
      level,
      httpMethod,
      requiredModule,
      isSimularEndpoint,
      normalizedUserRole,
    );

    return true;
  }

  private assertPermissionAllowsMethod(
    level: PermissionLevel,
    httpMethod: string,
    modulo: Exclude<ModuleKey, 'roles'>,
    isSimularEndpoint: boolean,
    roleName: string,
  ): void {
    if (level === 'NONE') {
      throw new ForbiddenException(
        `Acceso denegado: el rol "${roleName}" no tiene acceso al módulo "${modulo}"`,
      );
    }

    if (level === 'READ') {
      if (httpMethod === 'GET' || isSimularEndpoint) {
        return;
      }
      throw new ForbiddenException(
        `Acceso denegado: el rol "${roleName}" solo tiene permiso de lectura en el módulo "${modulo}"`,
      );
    }

    if (level === 'WRITE') {
      if (WRITE_HTTP_METHODS.has(httpMethod)) {
        return;
      }
      throw new ForbiddenException(
        `Acceso denegado: método HTTP "${httpMethod}" no permitido para el rol "${roleName}"`,
      );
    }

    throw new ForbiddenException(
      `Acceso denegado: permiso inválido en el módulo "${modulo}" para el rol "${roleName}"`,
    );
  }
}
