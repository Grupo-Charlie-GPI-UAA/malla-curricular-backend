import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { CorrelativasController } from './correlativas.controller';
import { CorrelativasService } from './correlativas.service';
import { Correlativa } from './entities/correlativa.entity';
import { RequisitoCreditos } from './entities/requisito-creditos.entity';
import { RequisitosCreditosController } from './requisitos-creditos.controller';
import { RequisitosCreditosService } from './requisitos-creditos.service';

/** Módulo 4 — Matriz de Prerrequisitos (EDT 4.1 y 4.2). */
@Module({
  imports: [
    TypeOrmModule.forFeature([Correlativa, RequisitoCreditos, PlanAsignatura]),
  ],
  controllers: [CorrelativasController, RequisitosCreditosController],
  providers: [CorrelativasService, RequisitosCreditosService],
  exports: [TypeOrmModule, CorrelativasService, RequisitosCreditosService],
})
export class PrerrequisitosModule {}
