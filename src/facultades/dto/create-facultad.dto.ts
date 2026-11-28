import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateFacultadDto {
  @ApiProperty({ example: 'FACYT', description: 'Código único de la facultad' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  codigo: string;

  @ApiProperty({
    example: 'Facultad de Ciencias y Tecnología',
    description: 'Nombre de la facultad',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre: string;

  @ApiPropertyOptional({
    example: true,
    default: true,
    description: 'Estado de la facultad',
  })
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
