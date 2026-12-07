import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Facultad } from '../facultades/entities/facultad.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { CarrerasController } from './carreras.controller';
import { CarrerasService } from './carreras.service';
import { Carrera } from './entities/carrera.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Carrera, Facultad, PlanEstudio])],
  controllers: [CarrerasController],
  providers: [CarrerasService],
  exports: [TypeOrmModule, CarrerasService],
})
export class CarrerasModule {}
