import { SetMetadata } from '@nestjs/common';
import type { ModuleKey } from '../constants/roles.constant';

export const MODULE_KEY = 'require_module';
export const CATALOG_READ_KEY = 'allow_catalog_read';

export const RequireModule = (...modulos: ModuleKey[]) =>
  SetMetadata(MODULE_KEY, modulos.length === 1 ? modulos[0] : modulos);

/**
 * Permite consultas GET (solo lectura) en catálogos de referencia a cualquier
 * usuario autenticado que posea al menos READ/WRITE en estructura, asignaturas,
 * prerrequisitos, historial, malla_dinamica o informes.
 */
export const AllowCatalogRead = () => SetMetadata(CATALOG_READ_KEY, true);
