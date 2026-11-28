import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsPositive,
  Min,
  ValidateIf,
} from 'class-validator';
import { TipoPlanAsignatura } from '../entities/plan-asignatura.entity';

export class CreatePlanAsignaturaDto {
  @ApiProperty({ example: 1, description: 'Número de semestre en la malla' })
  @IsInt()
  @Min(1)
  numero_semestre: number;

  @ApiProperty({
    enum: TipoPlanAsignatura,
    example: TipoPlanAsignatura.OBLIGATORIA,
    description: 'Tipo de asignatura en el plan (OBLIGATORIA u OPTATIVA)',
  })
  @IsEnum(TipoPlanAsignatura)
  tipo: TipoPlanAsignatura;

  @ApiPropertyOptional({
    example: 1,
    default: 1,
    description: 'Orden de visualización dentro del semestre',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  orden?: number;

  @ApiProperty({ example: 1, description: 'ID del plan de estudios' })
  @IsInt()
  @IsPositive()
  plan_estudio_id: number;

  @ApiPropertyOptional({
    example: 1,
    nullable: true,
    description:
      'ID de la asignatura (puede ser null para slots de materias optativas/electivas)',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt()
  @IsPositive()
  asignatura_id?: number | null;
}
