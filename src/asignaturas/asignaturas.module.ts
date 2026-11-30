import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AsignaturasController } from './asignaturas.controller';
import { AsignaturasService } from './asignaturas.service';
import { Asignatura } from './entities/asignatura.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';

@Module({
  imports: [
  TypeOrmModule.forFeature([
    Asignatura,
    PlanAsignatura,
  ]),
],
  controllers: [AsignaturasController],
  providers: [AsignaturasService],
  exports: [TypeOrmModule, AsignaturasService],
})
export class AsignaturasModule {}
