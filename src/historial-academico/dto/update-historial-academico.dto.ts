import { PartialType } from '@nestjs/swagger';
import { CreateHistorialAcademicoDto } from './create-historial-academico.dto';

export class UpdateHistorialAcademicoDto extends PartialType(CreateHistorialAcademicoDto) {}
