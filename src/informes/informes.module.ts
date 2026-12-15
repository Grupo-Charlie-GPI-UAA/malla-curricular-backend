import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { Carrera } from '../carreras/entities/carrera.entity';
import { Facultad } from '../facultades/entities/facultad.entity';
import { HistorialAcademico } from '../historial-academico/entities/historial-academico.entity';
import { MallaDinamicaModule } from '../malla-dinamica/malla-dinamica.module';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { InformesController } from './informes.controller';
import { InformesService } from './informes.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Facultad,
      Carrera,
      PlanEstudio,
      Asignatura,
      PlanAsignatura,
      Correlativa,
      HistorialAcademico,
      Usuario,
    ]),
    MallaDinamicaModule,
  ],
  controllers: [InformesController],
  providers: [InformesService],
  exports: [InformesService],
})
export class InformesModule {}
