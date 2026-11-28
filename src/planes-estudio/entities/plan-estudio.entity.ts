import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Carrera } from '../../carreras/entities/carrera.entity';
import { PlanAsignatura } from '../../plan-asignaturas/entities/plan-asignatura.entity';

@Entity('planes_estudio')
export class PlanEstudio {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'codigo_resolucion', type: 'varchar', length: 100 })
  codigo_resolucion: string;

  @Column({ name: 'anio_vigencia', type: 'int' })
  anio_vigencia: number;

  @Column({ name: 'nombre_plan', type: 'varchar', length: 150 })
  nombre_plan: string;

  @Column({ name: 'total_creditos', type: 'int' })
  total_creditos: number;

  @Column({ type: 'boolean', default: true })
  vigente: boolean;

  @Column({ name: 'carrera_id', type: 'int' })
  carrera_id: number;

  @ManyToOne(() => Carrera, (carrera) => carrera.planes_estudio, {
    eager: true,
    nullable: false,
  })
  @JoinColumn({ name: 'carrera_id' })
  carrera: Carrera;

  @OneToMany(() => PlanAsignatura, (planAsignatura) => planAsignatura.plan_estudio)
  plan_asignaturas: PlanAsignatura[];
}
