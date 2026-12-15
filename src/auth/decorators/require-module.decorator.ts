import { SetMetadata } from '@nestjs/common';
import type { ModuleKey } from '../constants/roles.constant';

export const MODULE_KEY = 'require_module';

export const RequireModule = (modulo: ModuleKey) =>
  SetMetadata(MODULE_KEY, modulo);
