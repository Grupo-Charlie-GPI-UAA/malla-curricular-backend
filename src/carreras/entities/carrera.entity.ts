import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Facultad } from '../../facultades/entities/facultad.entity';
import { PlanEstudio } from '../../planes-estudio/entities/plan-estudio.entity';

@Entity('carreras')
export class Carrera {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 20, unique: true })
  codigo: string;

  @Column({ type: 'varchar', length: 150 })
  nombre: string;

  @Column({ name: 'titulo_otorgado', type: 'varchar', length: 200 })
  titulo_otorgado: string;

  @Column({ name: 'duracion_semestres', type: 'int' })
  duracion_semestres: number;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @Column({ name: 'facultad_id', type: 'int' })
  facultad_id: number;

  @ManyToOne(() => Facultad, (facultad) => facultad.carreras, {
    eager: true,
    nullable: false,
  })
  @JoinColumn({ name: 'facultad_id' })
  facultad: Facultad;

  @OneToMany(() => PlanEstudio, (planEstudio) => planEstudio.carrera)
  planes_estudio: PlanEstudio[];
}
