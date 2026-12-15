import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsInt, IsPositive } from 'class-validator';

export class SimularMallaDto {
  @ApiProperty({
    example: 1,
    description: 'ID del plan de estudios sobre el cual simular el avance',
  })
  @IsInt()
  @IsPositive()
  plan_estudio_id: number;

  @ApiProperty({
    example: [1, 2, 3],
    description: 'Lista de IDs de asignaturas simuladas como aprobadas',
    type: [Number],
  })
  @IsArray()
  @IsInt({ each: true })
  @IsPositive({ each: true })
  asignaturas_aprobadas_ids: number[];
}
