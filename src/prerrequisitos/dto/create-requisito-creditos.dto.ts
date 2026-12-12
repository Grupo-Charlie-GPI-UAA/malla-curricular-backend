import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsPositive, Min } from 'class-validator';

export class CreateRequisitoCreditosDto {
  @ApiProperty({
    example: 40,
    description:
      'ID del registro plan-asignatura de la materia que exige los créditos',
  })
  @IsInt()
  @IsPositive()
  plan_asignatura_id: number;

  @ApiProperty({
    example: 180,
    description:
      'Créditos aprobados necesarios para habilitar la materia (no puede superar el total del plan)',
  })
  @IsInt()
  @Min(1)
  creditos_minimos: number;
}
