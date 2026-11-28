import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateRolDto {
  @ApiProperty({
    example: 'ADMIN',
    description: 'Nombre único del rol (ej: ADMIN, DIRECTOR, ESTUDIANTE)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  nombre: string;

  @ApiPropertyOptional({
    example: 'Administrador general del sistema',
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
}
