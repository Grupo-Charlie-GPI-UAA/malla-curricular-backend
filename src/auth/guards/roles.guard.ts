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
  PermissionModuleKey,
  RolePermissions,
} from '../constants/roles.constant';
import {
  CATALOG_READ_KEY,
  MODULE_KEY,
} from '../decorators/require-module.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';

const WRITE_HTTP_METHODS = new Set(['GET', 'POST', 'PATCH', 'PUT', 'DELETE']);

const CATALOG_DEPENDENT_MODULES: readonly PermissionModuleKey[] = [
  'estructura',
  'asignaturas',
  'prerrequisitos',
  'historial',
  'malla_dinamica',
  'informes',
];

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
    const rawRequiredModule = this.reflector.getAllAndOverride<
      ModuleKey | ModuleKey[]
    >(MODULE_KEY, [context.getHandler(), context.getClass()]);
    const requiredModules: ModuleKey[] = Array.isArray(rawRequiredModule)
      ? rawRequiredModule
      : rawRequiredModule !== undefined
        ? [rawRequiredModule]
        : [];
    const allowCatalogRead =
      this.reflector.getAllAndOverride<boolean>(CATALOG_READ_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) === true;

    if (
      (!requiredRoles || requiredRoles.length === 0) &&
      requiredModules.length === 0 &&
      !allowCatalogRead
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
      requiredModules.includes('malla_dinamica') &&
      httpMethod === 'POST' &&
      (requestPath.includes('/simular') ||
        context.getHandler()?.name === 'simular');

    // Módulo /api/roles: exclusivo de ADMIN (ningún rol dinámico ni otro rol base puede acceder)
    if (requiredModules.includes('roles')) {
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

    const resolvedPermisos = resolveRolePermissions(
      normalizedUserRole,
      rawPermisos,
      esSistema,
    );

    // Catálogos de referencia (solo lectura GET): permitido si posee al menos READ/WRITE
    // en estructura, asignaturas, prerrequisitos, historial, malla_dinamica o informes
    if (allowCatalogRead && httpMethod === 'GET') {
      const canReadCatalog = CATALOG_DEPENDENT_MODULES.some(
        (mod) =>
          resolvedPermisos[mod] === 'READ' || resolvedPermisos[mod] === 'WRITE',
      );
      if (canReadCatalog) {
        return true;
      }
      throw new ForbiddenException(
        `Acceso denegado: el rol "${normalizedUserRole}" no tiene permisos de consulta sobre catálogos de referencia`,
      );
    }

    const permissionModules = requiredModules.filter(
      (m): m is PermissionModuleKey => m !== 'roles',
    );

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

      if (permissionModules.length > 0) {
        this.assertAnyModuleAllowsMethod(
          permissionModules,
          resolvedPermisos,
          httpMethod,
          isSimularEndpoint,
          normalizedUserRole,
        );
      }

      return true;
    }

    // Roles dinámicos (es_sistema === false)
    if (permissionModules.length === 0) {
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

    this.assertAnyModuleAllowsMethod(
      permissionModules,
      resolvedPermisos,
      httpMethod,
      isSimularEndpoint,
      normalizedUserRole,
    );

    return true;
  }

  private assertAnyModuleAllowsMethod(
    modules: PermissionModuleKey[],
    permisos: RolePermissions,
    httpMethod: string,
    isSimularEndpoint: boolean,
    roleName: string,
  ): void {
    const allowed = modules.some((mod) =>
      this.doesLevelAllowMethod(
        permisos[mod] ?? 'NONE',
        httpMethod,
        isSimularEndpoint,
      ),
    );
    if (allowed) {
      return;
    }

    const moduloLabel = modules.join(' o ');
    const hasRead = modules.some((mod) => permisos[mod] === 'READ');
    if (hasRead) {
      throw new ForbiddenException(
        `Acceso denegado: el rol "${roleName}" solo tiene permiso de lectura en el módulo "${moduloLabel}"`,
      );
    }
    throw new ForbiddenException(
      `Acceso denegado: el rol "${roleName}" no tiene acceso al módulo "${moduloLabel}"`,
    );
  }

  private doesLevelAllowMethod(
    level: PermissionLevel,
    httpMethod: string,
    isSimularEndpoint: boolean,
  ): boolean {
    if (level === 'READ') {
      return httpMethod === 'GET' || isSimularEndpoint;
    }
    if (level === 'WRITE') {
      return WRITE_HTTP_METHODS.has(httpMethod);
    }
    return false;
  }
}
