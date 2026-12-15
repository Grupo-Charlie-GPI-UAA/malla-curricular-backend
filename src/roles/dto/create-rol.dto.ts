import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  VALID_PERMISSION_LEVELS,
  VALID_READ_ONLY_LEVELS,
} from '../../auth/constants/roles.constant';
import type {
  PermissionLevel,
  ReadOnlyPermissionLevel,
} from '../../auth/constants/roles.constant';

export class RolPermisosDto {
  @ApiPropertyOptional({
    enum: VALID_PERMISSION_LEVELS,
    default: 'NONE',
    description: 'Nivel de acceso al módulo de usuarios',
  })
  @IsOptional()
  @IsIn(VALID_PERMISSION_LEVELS)
  usuarios?: PermissionLevel;

  @ApiPropertyOptional({
    enum: VALID_PERMISSION_LEVELS,
    default: 'NONE',
    description: 'Nivel de acceso al módulo de estructura académica',
  })
  @IsOptional()
  @IsIn(VALID_PERMISSION_LEVELS)
  estructura?: PermissionLevel;

  @ApiPropertyOptional({
    enum: VALID_PERMISSION_LEVELS,
    default: 'NONE',
    description: 'Nivel de acceso al módulo de asignaturas y plan-asignaturas',
  })
  @IsOptional()
  @IsIn(VALID_PERMISSION_LEVELS)
  asignaturas?: PermissionLevel;

  @ApiPropertyOptional({
    enum: VALID_PERMISSION_LEVELS,
    default: 'NONE',
    description: 'Nivel de acceso al módulo de prerrequisitos',
  })
  @IsOptional()
  @IsIn(VALID_PERMISSION_LEVELS)
  prerrequisitos?: PermissionLevel;

  @ApiPropertyOptional({
    enum: VALID_PERMISSION_LEVELS,
    default: 'NONE',
    description: 'Nivel de acceso al módulo de historial académico',
  })
  @IsOptional()
  @IsIn(VALID_PERMISSION_LEVELS)
  historial?: PermissionLevel;

  @ApiPropertyOptional({
    enum: VALID_READ_ONLY_LEVELS,
    default: 'NONE',
    description:
      'Nivel de acceso al módulo de malla dinámica (solo NONE o READ para roles personalizados)',
  })
  @IsOptional()
  @IsIn(VALID_READ_ONLY_LEVELS)
  malla_dinamica?: ReadOnlyPermissionLevel;

  @ApiPropertyOptional({
    enum: VALID_READ_ONLY_LEVELS,
    default: 'NONE',
    description:
      'Nivel de acceso al módulo de informes (solo NONE o READ para roles personalizados)',
  })
  @IsOptional()
  @IsIn(VALID_READ_ONLY_LEVELS)
  informes?: ReadOnlyPermissionLevel;
}

export class CreateRolDto {
  @ApiProperty({
    example: 'AUDITOR_ACADEMICO',
    description: 'Nombre único del rol personalizado',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  nombre: string;

  @ApiPropertyOptional({
    example: 'Auditor de reportes y mallas curriculares',
    description: 'Descripción del rol',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  descripcion?: string;

  @ApiPropertyOptional({
    example: true,
    default: true,
    description: 'Estado del rol',
  })
  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  @ApiPropertyOptional({
    type: RolPermisosDto,
    description:
      'Permisos por módulo del rol personalizado (si se omite, todos los módulos inician en NONE)',
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => RolPermisosDto)
  permisos?: RolPermisosDto;
}
