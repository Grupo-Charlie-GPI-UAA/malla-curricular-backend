import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PlanAsignatura } from '../../plan-asignaturas/entities/plan-asignatura.entity';

/**
 * Créditos mínimos (EDT 4.2): cantidad de créditos aprobados que el estudiante
 * necesita para habilitar una materia del plan. Una sola condición por materia.
 */
@Entity('requisitos_creditos')
export class RequisitoCreditos {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'plan_asignatura_id', type: 'int', unique: true })
  plan_asignatura_id: number;

  @OneToOne(() => PlanAsignatura, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'plan_asignatura_id' })
  plan_asignatura: PlanAsignatura;

  @Column({ name: 'creditos_minimos', type: 'int' })
  creditos_minimos: number;
}
