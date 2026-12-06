import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HistorialAcademicoService } from './historial-academico.service';
import { HistorialAcademicoController } from './historial-academico.controller';
import { HistorialAcademico } from './entities/historial-academico.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';

@Module({
  imports: [TypeOrmModule.forFeature([HistorialAcademico, Usuario, Asignatura])],
  controllers: [HistorialAcademicoController],
  providers: [HistorialAcademicoService],
})
export class HistorialAcademicoModule {}