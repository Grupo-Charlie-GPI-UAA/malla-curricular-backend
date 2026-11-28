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

export class CreatePlanEstudioDto {
  @ApiProperty({
    example: 'Res. 001/2024',
    description: 'Código de resolución de aprobación',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  codigo_resolucion: string;

  @ApiProperty({ example: 2024, description: 'Año de vigencia del plan' })
  @IsInt()
  @Min(1990)
  anio_vigencia: number;

  @ApiProperty({
    example: 'Plan 2024',
    description: 'Nombre del plan de estudios',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre_plan: string;

  @ApiProperty({ example: 240, description: 'Total de créditos del plan' })
  @IsInt()
  @Min(0)
  total_creditos: number;

  @ApiPropertyOptional({
    example: true,
    default: true,
    description: 'Indica si el plan está vigente',
  })
  @IsOptional()
  @IsBoolean()
  vigente?: boolean;

  @ApiProperty({ example: 1, description: 'ID de la carrera asociada' })
  @IsInt()
  @IsPositive()
  carrera_id: number;
}
