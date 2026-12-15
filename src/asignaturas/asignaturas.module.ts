import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HistorialAcademico } from '../historial-academico/entities/historial-academico.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { AsignaturasController } from './asignaturas.controller';
import { AsignaturasService } from './asignaturas.service';
import { Asignatura } from './entities/asignatura.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Asignatura, PlanAsignatura, HistorialAcademico]),
  ],
  controllers: [AsignaturasController],
  providers: [AsignaturasService],
  exports: [TypeOrmModule, AsignaturasService],
})
export class AsignaturasModule {}
