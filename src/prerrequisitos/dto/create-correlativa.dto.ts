import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsPositive } from 'class-validator';

export class CreateCorrelativaDto {
  @ApiProperty({
    example: 12,
    description:
      'ID del registro plan-asignatura de la materia que exige la correlativa',
  })
  @IsInt()
  @IsPositive()
  plan_asignatura_id: number;

  @ApiProperty({
    example: 5,
    description:
      'ID del registro plan-asignatura de la materia que debe estar aprobada (mismo plan)',
  })
  @IsInt()
  @IsPositive()
  requisito_plan_asignatura_id: number;
}
