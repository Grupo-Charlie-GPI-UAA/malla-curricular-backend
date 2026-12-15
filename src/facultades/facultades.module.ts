import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HistorialAcademico } from '../historial-academico/entities/historial-academico.entity';
import { Facultad } from './entities/facultad.entity';
import { FacultadesController } from './facultades.controller';
import { FacultadesService } from './facultades.service';

@Module({
  imports: [TypeOrmModule.forFeature([Facultad, HistorialAcademico])],
  controllers: [FacultadesController],
  providers: [FacultadesService],
  exports: [TypeOrmModule, FacultadesService],
})
export class FacultadesModule {}
