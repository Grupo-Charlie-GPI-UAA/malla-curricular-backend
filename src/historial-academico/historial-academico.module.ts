import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HistorialAcademicoService } from './historial-academico.service';
import { HistorialAcademicoController } from './historial-academico.controller';
import { HistorialAcademico } from './entities/historial-academico.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import { RequisitoCreditos } from '../prerrequisitos/entities/requisito-creditos.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      HistorialAcademico,
      Usuario,
      Asignatura,
      PlanEstudio,
      PlanAsignatura,
      Correlativa,
      RequisitoCreditos,
    ]),
  ],
  controllers: [HistorialAcademicoController],
  providers: [HistorialAcademicoService],
})
export class HistorialAcademicoModule { }