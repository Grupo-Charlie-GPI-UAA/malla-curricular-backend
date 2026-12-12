import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { PlanAsignatura } from '../../plan-asignaturas/entities/plan-asignatura.entity';

/**
 * Correlativa directa (EDT 4.1): la materia `plan_asignatura` exige tener
 * aprobada la materia `requisito`. Ambas pertenecen al mismo plan de estudios,
 * porque una misma asignatura puede tener correlativas distintas según la carrera.
 */
@Entity('correlativas')
@Unique('UQ_correlativas_materia_requisito', [
  'plan_asignatura_id',
  'requisito_plan_asignatura_id',
])
@Check(
  'CHK_correlativas_no_autorreferencia',
  '"plan_asignatura_id" <> "requisito_plan_asignatura_id"',
)
export class Correlativa {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'plan_asignatura_id', type: 'int' })
  plan_asignatura_id: number;

  @ManyToOne(() => PlanAsignatura, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'plan_asignatura_id' })
  plan_asignatura: PlanAsignatura;

  @Column({ name: 'requisito_plan_asignatura_id', type: 'int' })
  requisito_plan_asignatura_id: number;

  @ManyToOne(() => PlanAsignatura, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'requisito_plan_asignatura_id' })
  requisito: PlanAsignatura;
}
