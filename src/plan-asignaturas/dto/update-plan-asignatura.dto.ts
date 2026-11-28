import { PartialType } from '@nestjs/swagger';
import { CreatePlanAsignaturaDto } from './create-plan-asignatura.dto';

export class UpdatePlanAsignaturaDto extends PartialType(
  CreatePlanAsignaturaDto,
) {}
