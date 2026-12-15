import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PlanEstudio } from '../../planes-estudio/entities/plan-estudio.entity';
import { Rol } from '../../roles/entities/rol.entity';

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'nombre_completo', type: 'varchar', length: 150 })
  nombre_completo: string;

  @Column({ type: 'varchar', length: 30, unique: true })
  ci: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  email: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255, select: false })
  password_hash?: string;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  created_at: Date;

  @Column({ name: 'rol_id', type: 'int' })
  rol_id: number;

  @ManyToOne(() => Rol, (rol) => rol.usuarios, {
    eager: true,
    nullable: false,
  })
  @JoinColumn({ name: 'rol_id' })
  rol: Rol;

  @Column({ name: 'plan_estudio_id', type: 'int', nullable: true })
  plan_estudio_id: number | null;

  @ManyToOne(() => PlanEstudio, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'plan_estudio_id' })
  plan_estudio: PlanEstudio | null;
}
