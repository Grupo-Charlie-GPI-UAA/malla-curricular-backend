import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateUsuarioDto {
  @ApiProperty({ example: 'Juan Pérez', description: 'Nombre completo' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre_completo: string;

  @ApiProperty({ example: '4567890', description: 'Cédula de identidad única' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  ci: string;

  @ApiProperty({
    example: 'juan.perez@uaa.edu.py',
    description: 'Correo electrónico único',
  })
  @IsEmail()
  @MaxLength(150)
  email: string;

  @ApiProperty({
    example: 'claveSegura123',
    minLength: 6,
    description: 'Contraseña en texto plano (se almacenará hasheada)',
  })
  @IsString()
  @MinLength(6)
  @MaxLength(100)
  password: string;

  @ApiPropertyOptional({
    example: true,
    default: true,
    description: 'Estado del usuario',
  })
  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  @ApiProperty({ example: 1, description: 'ID del rol asignado' })
  @IsInt()
  @IsPositive()
  rol_id: number;

  @ApiPropertyOptional({
    example: 1,
    nullable: true,
    description: 'ID del plan de estudio asignado al usuario (opcional)',
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  plan_estudio_id?: number | null;
}
