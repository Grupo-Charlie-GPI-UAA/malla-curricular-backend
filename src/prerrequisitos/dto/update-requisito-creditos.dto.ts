import { PartialType } from '@nestjs/swagger';
import { CreateRequisitoCreditosDto } from './create-requisito-creditos.dto';

export class UpdateRequisitoCreditosDto extends PartialType(
  CreateRequisitoCreditosDto,
) {}
