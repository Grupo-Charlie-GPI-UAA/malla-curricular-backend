import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlanesEstudioModule } from '../planes-estudio/planes-estudio.module';
import { Facultad } from './entities/facultad.entity';
import { FacultadesController } from './facultades.controller';
import { FacultadesService } from './facultades.service';

@Module({
  imports: [TypeOrmModule.forFeature([Facultad]), PlanesEstudioModule],
  controllers: [FacultadesController],
  providers: [FacultadesService],
  exports: [TypeOrmModule, FacultadesService],
})
export class FacultadesModule {}
