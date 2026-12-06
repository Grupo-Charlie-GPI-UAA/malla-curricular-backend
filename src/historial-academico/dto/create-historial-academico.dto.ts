import { IsEnum, IsInt, IsNumber, IsOptional, Matches, Max, Min } from 'class-validator';
import { EstadoHistorial } from '../entities/historial-academico.entity';

export class CreateHistorialAcademicoDto {
    @IsInt()
    usuario_id: number;

    @IsInt()
    asignatura_id: number;

    @Matches(/^\d{4}-[12]$/, { message: 'periodo debe tener el formato 2026-1' })
    periodo: string;

    @IsOptional()
    @IsNumber()
    @Min(0)
    @Max(5) // ajusta a tu escala de notas
    nota?: number;

    @IsEnum(EstadoHistorial)
    estado: EstadoHistorial;

    @IsOptional()
    @IsInt()
    @Min(1)
    intento?: number;
}
