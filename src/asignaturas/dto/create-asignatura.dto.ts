import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateAsignaturaDto {
  @ApiProperty({ example: 'INF101', description: 'Código único de la asignatura' })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: 'codigo no puede estar vacío' })
  @MaxLength(30)
  codigo: string;

  @ApiProperty({
    example: 'Algoritmos y Programación I',
    description: 'Nombre de la asignatura',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: 'nombre no puede estar vacío' })
  @MaxLength(150)
  nombre: string;

  @ApiProperty({ example: 4, description: 'Cantidad de créditos' })
  @IsInt()
  @Min(0)
  creditos: number;

  @ApiProperty({ example: 2, description: 'Horas teóricas semanales/totales' })
  @IsInt()
  @Min(0)
  horas_teoricas: number;

  @ApiProperty({ example: 4, description: 'Horas prácticas semanales/totales' })
  @IsInt()
  @Min(0)
  horas_practicas: number;

  @ApiPropertyOptional({
    example: true,
    default: true,
    description: 'Estado de la asignatura',
  })
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
