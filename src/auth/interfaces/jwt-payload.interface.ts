import type { RolePermissions } from '../constants/roles.constant';

export interface JwtPayload {
  sub: number;
  email: string;
  rol: string;
  rol_nombre?: string;
  es_sistema?: boolean;
  permisos?: RolePermissions;
}
