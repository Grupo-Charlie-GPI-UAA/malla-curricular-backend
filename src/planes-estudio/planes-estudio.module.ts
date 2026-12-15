import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Carrera } from '../carreras/entities/carrera.entity';
import { HistorialAcademico } from '../historial-academico/entities/historial-academico.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { PlanEstudio } from './entities/plan-estudio.entity';
import { EstadisticasEstudiantesService } from './estadisticas-estudiantes.service';
import { PlanesEstudioController } from './planes-estudio.controller';
import { PlanesEstudioService } from './planes-estudio.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PlanEstudio,
      Carrera,
      PlanAsignatura,
      HistorialAcademico,
      Usuario,
    ]),
  ],
  controllers: [PlanesEstudioController],
  providers: [PlanesEstudioService, EstadisticasEstudiantesService],
  exports: [
    TypeOrmModule,
    PlanesEstudioService,
    EstadisticasEstudiantesService,
  ],
})
export class PlanesEstudioModule {}
