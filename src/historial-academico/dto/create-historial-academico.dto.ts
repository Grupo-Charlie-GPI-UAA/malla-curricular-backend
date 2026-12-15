import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { EstadoHistorial } from '../entities/historial-academico.entity';

export const PERIODO_HISTORIAL_REGEX = /^\d{4}(-[12]|\/(Otoño|Primavera))$/i;

export class CreateHistorialAcademicoDto {
  @IsInt()
  usuario_id: number;

  @IsInt()
  asignatura_id: number;

  @IsInt()
  plan_estudio_id: number;

  @Matches(PERIODO_HISTORIAL_REGEX, {
    message:
      'periodo debe tener el formato YYYY/Otoño, YYYY/Primavera o YYYY-1',
  })
  periodo: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(5)
  nota?: number | null;

  @IsEnum(EstadoHistorial)
  estado: EstadoHistorial;

  @IsOptional()
  @IsInt()
  @Min(1)
  intento?: number;
}