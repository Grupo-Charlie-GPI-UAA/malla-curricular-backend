import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { PlanAsignatura } from './entities/plan-asignatura.entity';
import { PlanAsignaturasController } from './plan-asignaturas.controller';
import { PlanAsignaturasService } from './plan-asignaturas.service';

@Module({
  imports: [TypeOrmModule.forFeature([PlanAsignatura, PlanEstudio, Asignatura])],
  controllers: [PlanAsignaturasController],
  providers: [PlanAsignaturasService],
  exports: [TypeOrmModule, PlanAsignaturasService],
})
export class PlanAsignaturasModule {}
