import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Asignatura } from '../../asignaturas/entities/asignatura.entity';
import { PlanEstudio } from '../../planes-estudio/entities/plan-estudio.entity';

export enum TipoPlanAsignatura {
  OBLIGATORIA = 'OBLIGATORIA',
  OPTATIVA = 'OPTATIVA',
}

@Entity('plan_asignaturas')
export class PlanAsignatura {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'numero_semestre', type: 'int' })
  numero_semestre: number;

  @Column({
    type: 'enum',
    enum: TipoPlanAsignatura,
    default: TipoPlanAsignatura.OBLIGATORIA,
  })
  tipo: TipoPlanAsignatura;

  @Column({ type: 'int', default: 1 })
  orden: number;

  @Column({ name: 'plan_estudio_id', type: 'int' })
  plan_estudio_id: number;

  @ManyToOne(() => PlanEstudio, (planEstudio) => planEstudio.plan_asignaturas, {
    eager: true,
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'plan_estudio_id' })
  plan_estudio: PlanEstudio;

  @Column({ name: 'asignatura_id', type: 'int', nullable: true })
  asignatura_id: number | null;

  @ManyToOne(() => Asignatura, (asignatura) => asignatura.plan_asignaturas, {
    eager: true,
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'asignatura_id' })
  asignatura: Asignatura | null;
}
