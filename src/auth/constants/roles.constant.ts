export enum RoleName {
  ADMIN = 'ADMIN',
  COORDINADOR = 'COORDINADOR',
  SECRETARIA = 'SECRETARIA',
  DOCENTE = 'DOCENTE',
  ESTUDIANTE = 'ESTUDIANTE',
}

export const ALL_ROLES: RoleName[] = [
  RoleName.ADMIN,
  RoleName.COORDINADOR,
  RoleName.SECRETARIA,
  RoleName.DOCENTE,
  RoleName.ESTUDIANTE,
];

export type PermissionLevel = 'NONE' | 'READ' | 'WRITE';

export type ReadOnlyPermissionLevel = 'NONE' | 'READ';

export type PermissionModuleKey =
  | 'usuarios'
  | 'estructura'
  | 'asignaturas'
  | 'prerrequisitos'
  | 'historial'
  | 'malla_dinamica'
  | 'informes';

export type ModuleKey = 'roles' | PermissionModuleKey;

export interface RolePermissions {
  usuarios: PermissionLevel;
  estructura: PermissionLevel;
  asignaturas: PermissionLevel;
  prerrequisitos: PermissionLevel;
  historial: PermissionLevel;
  malla_dinamica: PermissionLevel;
  informes: PermissionLevel;
}

export const PERMISSION_MODULES: PermissionModuleKey[] = [
  'usuarios',
  'estructura',
  'asignaturas',
  'prerrequisitos',
  'historial',
  'malla_dinamica',
  'informes',
];

export const READ_ONLY_CUSTOM_MODULES: ReadonlySet<PermissionModuleKey> =
  new Set<PermissionModuleKey>(['malla_dinamica', 'informes']);

export const VALID_PERMISSION_LEVELS: readonly PermissionLevel[] = [
  'NONE',
  'READ',
  'WRITE',
];

export const VALID_READ_ONLY_LEVELS: readonly ReadOnlyPermissionLevel[] = [
  'NONE',
  'READ',
];

export const DEFAULT_EMPTY_PERMISSIONS: RolePermissions = {
  usuarios: 'NONE',
  estructura: 'NONE',
  asignaturas: 'NONE',
  prerrequisitos: 'NONE',
  historial: 'NONE',
  malla_dinamica: 'NONE',
  informes: 'NONE',
};

export const SYSTEM_ROLE_PERMISSIONS: Record<RoleName, RolePermissions> = {
  [RoleName.ADMIN]: {
    usuarios: 'WRITE',
    estructura: 'WRITE',
    asignaturas: 'WRITE',
    prerrequisitos: 'WRITE',
    historial: 'WRITE',
    malla_dinamica: 'WRITE',
    informes: 'WRITE',
  },
  [RoleName.COORDINADOR]: {
    usuarios: 'NONE',
    estructura: 'WRITE',
    asignaturas: 'WRITE',
    prerrequisitos: 'WRITE',
    historial: 'WRITE',
    malla_dinamica: 'READ',
    informes: 'READ',
  },
  [RoleName.SECRETARIA]: {
    usuarios: 'WRITE',
    estructura: 'READ',
    asignaturas: 'NONE',
    prerrequisitos: 'NONE',
    historial: 'READ',
    malla_dinamica: 'READ',
    informes: 'READ',
  },
  [RoleName.DOCENTE]: {
    usuarios: 'NONE',
    estructura: 'NONE',
    asignaturas: 'READ',
    prerrequisitos: 'READ',
    historial: 'NONE',
    malla_dinamica: 'READ',
    informes: 'READ',
  },
  [RoleName.ESTUDIANTE]: {
    usuarios: 'NONE',
    estructura: 'NONE',
    asignaturas: 'NONE',
    prerrequisitos: 'NONE',
    historial: 'READ',
    malla_dinamica: 'READ',
    informes: 'READ',
  },
};

export function isBaseRoleName(roleName?: string | null): roleName is RoleName {
  if (!roleName) {
    return false;
  }
  const normalized = roleName.trim().toUpperCase();
  return ALL_ROLES.includes(normalized as RoleName);
}

export function resolveRolePermissions(
  roleName?: string | null,
  permisos?: Partial<RolePermissions> | null,
  esSistema?: boolean,
): RolePermissions {
  if (permisos && typeof permisos === 'object') {
    return {
      ...DEFAULT_EMPTY_PERMISSIONS,
      ...permisos,
    };
  }
  if (
    roleName &&
    (esSistema === true || (esSistema === undefined && isBaseRoleName(roleName)))
  ) {
    const normalized = roleName.trim().toUpperCase() as RoleName;
    if (SYSTEM_ROLE_PERMISSIONS[normalized]) {
      return { ...SYSTEM_ROLE_PERMISSIONS[normalized] };
    }
  }
  return { ...DEFAULT_EMPTY_PERMISSIONS };
}
