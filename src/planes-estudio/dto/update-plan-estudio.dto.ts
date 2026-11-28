import { PartialType } from '@nestjs/swagger';
import { CreatePlanEstudioDto } from './create-plan-estudio.dto';

export class UpdatePlanEstudioDto extends PartialType(CreatePlanEstudioDto) {}
