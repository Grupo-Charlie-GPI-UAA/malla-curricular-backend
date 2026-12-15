import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HistorialAcademico } from '../historial-academico/entities/historial-academico.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import { RequisitoCreditos } from '../prerrequisitos/entities/requisito-creditos.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { MallaDinamicaController } from './malla-dinamica.controller';
import { MallaDinamicaService } from './malla-dinamica.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PlanEstudio,
      PlanAsignatura,
      Correlativa,
      RequisitoCreditos,
      HistorialAcademico,
      Usuario,
    ]),
  ],
  controllers: [MallaDinamicaController],
  providers: [MallaDinamicaService],
  exports: [MallaDinamicaService],
})
export class MallaDinamicaModule {}
