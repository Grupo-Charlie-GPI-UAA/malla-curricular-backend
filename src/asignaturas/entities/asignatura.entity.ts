import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { PlanAsignatura } from '../../plan-asignaturas/entities/plan-asignatura.entity';

@Entity('asignaturas')
export class Asignatura {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 30, unique: true })
  codigo: string;

  @Column({ type: 'varchar', length: 150 })
  nombre: string;

  @Column({ type: 'int' })
  creditos: number;

  @Column({ name: 'horas_teoricas', type: 'int' })
  horas_teoricas: number;

  @Column({ name: 'horas_practicas', type: 'int' })
  horas_practicas: number;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @OneToMany(() => PlanAsignatura, (planAsignatura) => planAsignatura.asignatura)
  plan_asignaturas: PlanAsignatura[];
}
