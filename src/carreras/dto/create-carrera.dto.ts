import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateCarreraDto {
  @ApiProperty({ example: 'INF', description: 'Código único de la carrera' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  codigo: string;

  @ApiProperty({
    example: 'Ingeniería Informática',
    description: 'Nombre de la carrera',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre: string;

  @ApiProperty({
    example: 'Ingeniero en Informática',
    description: 'Título otorgado al egresar',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  titulo_otorgado: string;

  @ApiProperty({ example: 10, description: 'Duración en semestres' })
  @IsInt()
  @Min(1)
  duracion_semestres: number;

  @ApiPropertyOptional({
    example: true,
    default: true,
    description: 'Estado de la carrera',
  })
  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  @ApiProperty({ example: 1, description: 'ID de la facultad a la que pertenece' })
  @IsInt()
  @IsPositive()
  facultad_id: number;
}
