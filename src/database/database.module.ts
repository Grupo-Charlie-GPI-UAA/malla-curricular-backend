import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { Carrera } from '../carreras/entities/carrera.entity';
import { Facultad } from '../facultades/entities/facultad.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Rol } from '../roles/entities/rol.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { SeederService } from './seeder.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Rol,
      Usuario,
      Facultad,
      Carrera,
      PlanEstudio,
      Asignatura,
      PlanAsignatura,
    ]),
  ],
  providers: [SeederService],
})
export class DatabaseModule {}
