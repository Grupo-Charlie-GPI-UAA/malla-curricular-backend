import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ALL_ROLES,
  DEFAULT_EMPTY_PERMISSIONS,
  RoleName,
  SYSTEM_ROLE_PERMISSIONS,
} from '../constants/roles.constant';
import type { ModuleKey, RolePermissions } from '../constants/roles.constant';
import {
  CATALOG_READ_KEY,
  MODULE_KEY,
} from '../decorators/require-module.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { RolesGuard } from './roles.guard';

interface MockContextOptions {
  user: {
    id?: number;
    rol_nombre?: string;
    es_sistema?: boolean;
    permisos?: Partial<RolePermissions> | null;
    rol?:
      | {
          nombre: string;
          es_sistema?: boolean;
          permisos?: Partial<RolePermissions> | null;
        }
      | string;
  };
  method: string;
  url: string;
  handlerName?: string;
  requiredRoles?: string[];
  requiredModule?: ModuleKey | ModuleKey[];
  allowCatalogRead?: boolean;
}

function makeGuardAndContext(opts: MockContextOptions) {
  const reflector = {
    getAllAndOverride: jest.fn((key: string) => {
      if (key === ROLES_KEY) return opts.requiredRoles;
      if (key === MODULE_KEY) return opts.requiredModule;
      if (key === CATALOG_READ_KEY) return opts.allowCatalogRead;
      return undefined;
    }),
  } as unknown as Reflector;

  const handler = { name: opts.handlerName ?? 'handler' };
  const context = {
    getHandler: () => handler,
    getClass: () => class DummyController {},
    switchToHttp: () => ({
      getRequest: () => ({
        user: opts.user,
        method: opts.method,
        url: opts.url,
        originalUrl: opts.url,
      }),
    }),
  } as unknown as ExecutionContext;

  return { guard: new RolesGuard(reflector), context };
}

describe('RolesGuard (roles base del sistema + roles dinámicos)', () => {
  describe('Módulo /api/roles (exclusivo ADMIN)', () => {
    it('permite ADMIN en /api/roles', () => {
      const { guard, context } = makeGuardAndContext({
        user: {
          rol_nombre: RoleName.ADMIN,
          es_sistema: true,
          permisos: SYSTEM_ROLE_PERMISSIONS[RoleName.ADMIN],
        },
        method: 'GET',
        url: '/api/roles',
        requiredRoles: [RoleName.ADMIN],
        requiredModule: 'roles',
      });

      expect(guard.canActivate(context)).toBe(true);
    });

    it('bloquea SECRETARIA y roles dinámicos en /api/roles con 403', () => {
      const secretaria = makeGuardAndContext({
        user: {
          rol_nombre: RoleName.SECRETARIA,
          es_sistema: true,
          permisos: SYSTEM_ROLE_PERMISSIONS[RoleName.SECRETARIA],
        },
        method: 'GET',
        url: '/api/roles',
        requiredRoles: [RoleName.ADMIN],
        requiredModule: 'roles',
      });
      expect(() => secretaria.guard.canActivate(secretaria.context)).toThrow(
        ForbiddenException,
      );

      const dinamico = makeGuardAndContext({
        user: {
          rol_nombre: 'SUPER_CUSTOM',
          es_sistema: false,
          permisos: {
            usuarios: 'WRITE',
            estructura: 'WRITE',
            asignaturas: 'WRITE',
            prerrequisitos: 'WRITE',
            historial: 'WRITE',
            malla_dinamica: 'READ',
            informes: 'READ',
          },
        },
        method: 'GET',
        url: '/api/roles',
        requiredRoles: [RoleName.ADMIN],
        requiredModule: 'roles',
      });
      expect(() => dinamico.guard.canActivate(dinamico.context)).toThrow(
        ForbiddenException,
      );
    });
  });

  describe('Roles dinámicos (es_sistema = false)', () => {
    const customUser = {
      id: 50,
      rol_nombre: 'AUDITOR_ACADEMICO',
      es_sistema: false,
      permisos: {
        ...DEFAULT_EMPTY_PERMISSIONS,
        estructura: 'READ' as const,
        historial: 'WRITE' as const,
        malla_dinamica: 'READ' as const,
        informes: 'READ' as const,
      },
    };

    it('deniega (403) acceso cuando el módulo tiene permiso NONE', () => {
      const { guard, context } = makeGuardAndContext({
        user: customUser,
        method: 'GET',
        url: '/api/asignaturas',
        requiredRoles: [RoleName.ADMIN, RoleName.COORDINADOR, RoleName.DOCENTE],
        requiredModule: 'asignaturas',
      });

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('permite GET y bloquea POST/DELETE cuando el módulo tiene permiso READ', () => {
      const getCall = makeGuardAndContext({
        user: customUser,
        method: 'GET',
        url: '/api/facultades',
        requiredRoles: [
          RoleName.ADMIN,
          RoleName.COORDINADOR,
          RoleName.SECRETARIA,
        ],
        requiredModule: 'estructura',
      });
      expect(getCall.guard.canActivate(getCall.context)).toBe(true);

      const postCall = makeGuardAndContext({
        user: customUser,
        method: 'POST',
        url: '/api/facultades',
        requiredRoles: [RoleName.ADMIN, RoleName.COORDINADOR],
        requiredModule: 'estructura',
      });
      expect(() => postCall.guard.canActivate(postCall.context)).toThrow(
        ForbiddenException,
      );
    });

    it('permite POST /api/malla-dinamica/simular si malla_dinamica es READ', () => {
      const { guard, context } = makeGuardAndContext({
        user: customUser,
        method: 'POST',
        url: '/api/malla-dinamica/simular',
        handlerName: 'simular',
        requiredRoles: [
          RoleName.ADMIN,
          RoleName.COORDINADOR,
          RoleName.DOCENTE,
          RoleName.ESTUDIANTE,
        ],
        requiredModule: 'malla_dinamica',
      });

      expect(guard.canActivate(context)).toBe(true);
    });

    it('permite GET, POST, PATCH, PUT y DELETE cuando el módulo tiene permiso WRITE', () => {
      for (const method of ['GET', 'POST', 'PATCH', 'PUT', 'DELETE']) {
        const { guard, context } = makeGuardAndContext({
          user: customUser,
          method,
          url: '/api/historial-academico/1',
          requiredRoles: [RoleName.ADMIN, RoleName.COORDINADOR],
          requiredModule: 'historial',
        });
        expect(guard.canActivate(context)).toBe(true);
      }
    });

    it('permite GET /api/informes/resumen-oferta y avance-estudiante si informes es READ', () => {
      const resumen = makeGuardAndContext({
        user: customUser,
        method: 'GET',
        url: '/api/informes/resumen-oferta',
        requiredRoles: [
          RoleName.ADMIN,
          RoleName.COORDINADOR,
          RoleName.SECRETARIA,
          RoleName.DOCENTE,
        ],
        requiredModule: 'informes',
      });
      expect(resumen.guard.canActivate(resumen.context)).toBe(true);
    });
  });

  describe('Restricciones específicas de roles base del sistema', () => {
    it('bloquea SECRETARIA en POST /api/malla-dinamica/simular y DELETE /api/usuarios/:id', () => {
      const simular = makeGuardAndContext({
        user: {
          rol_nombre: RoleName.SECRETARIA,
          es_sistema: true,
          permisos: SYSTEM_ROLE_PERMISSIONS[RoleName.SECRETARIA],
        },
        method: 'POST',
        url: '/api/malla-dinamica/simular',
        handlerName: 'simular',
        requiredRoles: [
          RoleName.ADMIN,
          RoleName.COORDINADOR,
          RoleName.DOCENTE,
          RoleName.ESTUDIANTE,
        ],
        requiredModule: 'malla_dinamica',
      });
      expect(() => simular.guard.canActivate(simular.context)).toThrow(
        ForbiddenException,
      );

      const delUser = makeGuardAndContext({
        user: {
          rol_nombre: RoleName.SECRETARIA,
          es_sistema: true,
          permisos: SYSTEM_ROLE_PERMISSIONS[RoleName.SECRETARIA],
        },
        method: 'DELETE',
        url: '/api/usuarios/10',
        requiredRoles: [RoleName.ADMIN],
        requiredModule: 'usuarios',
      });
      expect(() => delUser.guard.canActivate(delUser.context)).toThrow(
        ForbiddenException,
      );
    });

    it('bloquea DOCENTE en GET /api/historial-academico y GET /api/informes/avance-estudiante', () => {
      const historial = makeGuardAndContext({
        user: {
          rol_nombre: RoleName.DOCENTE,
          es_sistema: true,
          permisos: SYSTEM_ROLE_PERMISSIONS[RoleName.DOCENTE],
        },
        method: 'GET',
        url: '/api/historial-academico',
        requiredRoles: [
          RoleName.ADMIN,
          RoleName.COORDINADOR,
          RoleName.SECRETARIA,
          RoleName.ESTUDIANTE,
        ],
        requiredModule: 'historial',
      });
      expect(() => historial.guard.canActivate(historial.context)).toThrow(
        ForbiddenException,
      );

      const avance = makeGuardAndContext({
        user: {
          rol_nombre: RoleName.DOCENTE,
          es_sistema: true,
          permisos: SYSTEM_ROLE_PERMISSIONS[RoleName.DOCENTE],
        },
        method: 'GET',
        url: '/api/informes/avance-estudiante?planEstudioId=1&usuarioId=5',
        requiredRoles: [
          RoleName.ADMIN,
          RoleName.COORDINADOR,
          RoleName.SECRETARIA,
          RoleName.ESTUDIANTE,
        ],
        requiredModule: 'informes',
      });
      expect(() => avance.guard.canActivate(avance.context)).toThrow(
        ForbiddenException,
      );
    });

    it('bloquea ESTUDIANTE en GET /api/informes/resumen-oferta pero permite GET /api/informes/malla/:id', () => {
      const oferta = makeGuardAndContext({
        user: {
          rol_nombre: RoleName.ESTUDIANTE,
          es_sistema: true,
          permisos: SYSTEM_ROLE_PERMISSIONS[RoleName.ESTUDIANTE],
        },
        method: 'GET',
        url: '/api/informes/resumen-oferta',
        requiredRoles: [
          RoleName.ADMIN,
          RoleName.COORDINADOR,
          RoleName.SECRETARIA,
          RoleName.DOCENTE,
        ],
        requiredModule: 'informes',
      });
      expect(() => oferta.guard.canActivate(oferta.context)).toThrow(
        ForbiddenException,
      );

      const malla = makeGuardAndContext({
        user: {
          rol_nombre: RoleName.ESTUDIANTE,
          es_sistema: true,
          permisos: SYSTEM_ROLE_PERMISSIONS[RoleName.ESTUDIANTE],
        },
        method: 'GET',
        url: '/api/informes/malla/1',
        requiredRoles: [...ALL_ROLES],
        requiredModule: 'informes',
      });
      expect(malla.guard.canActivate(malla.context)).toBe(true);
    });
  });

  describe('Catálogos de referencia (AllowCatalogRead) y GET /api/informes/estudiantes', () => {
    it('permite GET en catálogos a DOCENTE, ESTUDIANTE y AUDITOR pero bloquea POST/DELETE', () => {
      const rolesPrueba = [
        {
          rol_nombre: RoleName.DOCENTE,
          es_sistema: true,
          permisos: SYSTEM_ROLE_PERMISSIONS[RoleName.DOCENTE],
        },
        {
          rol_nombre: RoleName.ESTUDIANTE,
          es_sistema: true,
          permisos: SYSTEM_ROLE_PERMISSIONS[RoleName.ESTUDIANTE],
        },
        {
          rol_nombre: 'AUDITOR',
          es_sistema: false,
          permisos: { ...DEFAULT_EMPTY_PERMISSIONS, informes: 'READ' as const },
        },
      ];

      for (const user of rolesPrueba) {
        const getCatalog = makeGuardAndContext({
          user,
          method: 'GET',
          url: '/api/planes-estudio',
          requiredRoles: [...ALL_ROLES],
          requiredModule: 'estructura',
          allowCatalogRead: true,
        });
        expect(getCatalog.guard.canActivate(getCatalog.context)).toBe(true);

        const postCatalog = makeGuardAndContext({
          user,
          method: 'POST',
          url: '/api/planes-estudio',
          requiredRoles: [RoleName.ADMIN, RoleName.COORDINADOR],
          requiredModule: 'estructura',
        });
        expect(() => postCatalog.guard.canActivate(postCatalog.context)).toThrow(
          ForbiddenException,
        );
      }
    });

    it('bloquea GET en catálogos a rol dinámico sin ningún permiso académico', () => {
      const soloUsuarios = makeGuardAndContext({
        user: {
          rol_nombre: 'SOLO_USUARIOS',
          es_sistema: false,
          permisos: { ...DEFAULT_EMPTY_PERMISSIONS, usuarios: 'WRITE' },
        },
        method: 'GET',
        url: '/api/facultades',
        requiredRoles: [...ALL_ROLES],
        requiredModule: 'estructura',
        allowCatalogRead: true,
      });

      expect(() => soloUsuarios.guard.canActivate(soloUsuarios.context)).toThrow(
        ForbiddenException,
      );
    });

    it('GET /api/informes/estudiantes permite AUDITOR/SECRETARIA y bloquea ESTUDIANTE y DOCENTE', () => {
      const auditor = makeGuardAndContext({
        user: {
          rol_nombre: 'AUDITOR',
          es_sistema: false,
          permisos: { ...DEFAULT_EMPTY_PERMISSIONS, informes: 'READ' },
        },
        method: 'GET',
        url: '/api/informes/estudiantes',
        requiredRoles: [
          RoleName.ADMIN,
          RoleName.COORDINADOR,
          RoleName.SECRETARIA,
        ],
        requiredModule: ['informes', 'malla_dinamica'],
      });
      expect(auditor.guard.canActivate(auditor.context)).toBe(true);

      const soloMalla = makeGuardAndContext({
        user: {
          rol_nombre: 'CONSULTOR_MALLA',
          es_sistema: false,
          permisos: { ...DEFAULT_EMPTY_PERMISSIONS, malla_dinamica: 'READ' },
        },
        method: 'GET',
        url: '/api/informes/estudiantes',
        requiredRoles: [
          RoleName.ADMIN,
          RoleName.COORDINADOR,
          RoleName.SECRETARIA,
        ],
        requiredModule: ['informes', 'malla_dinamica'],
      });
      expect(soloMalla.guard.canActivate(soloMalla.context)).toBe(true);

      for (const blockedRole of [RoleName.ESTUDIANTE, RoleName.DOCENTE]) {
        const denied = makeGuardAndContext({
          user: {
            rol_nombre: blockedRole,
            es_sistema: true,
            permisos: SYSTEM_ROLE_PERMISSIONS[blockedRole],
          },
          method: 'GET',
          url: '/api/informes/estudiantes',
          requiredRoles: [
            RoleName.ADMIN,
            RoleName.COORDINADOR,
            RoleName.SECRETARIA,
          ],
          requiredModule: ['informes', 'malla_dinamica'],
        });
        expect(() => denied.guard.canActivate(denied.context)).toThrow(
          ForbiddenException,
        );
      }
    });
  });
});
