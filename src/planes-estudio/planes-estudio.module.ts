import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Carrera } from '../carreras/entities/carrera.entity';
import { PlanEstudio } from './entities/plan-estudio.entity';
import { PlanesEstudioController } from './planes-estudio.controller';
import { PlanesEstudioService } from './planes-estudio.service';

@Module({
  imports: [TypeOrmModule.forFeature([PlanEstudio, Carrera])],
  controllers: [PlanesEstudioController],
  providers: [PlanesEstudioService],
  exports: [TypeOrmModule, PlanesEstudioService],
})
export class PlanesEstudioModule {}
