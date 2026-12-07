import { PartialType } from '@nestjs/swagger';
import { CreateCorrelativaDto } from './create-correlativa.dto';

export class UpdateCorrelativaDto extends PartialType(CreateCorrelativaDto) {}
