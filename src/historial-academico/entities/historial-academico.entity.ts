import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    Unique,
} from 'typeorm';
import { Usuario } from '../../usuarios/entities/usuario.entity';
import { Asignatura } from '../../asignaturas/entities/asignatura.entity';
import { PlanEstudio } from '../../planes-estudio/entities/plan-estudio.entity';

export enum EstadoHistorial {
    APROBADO = 'APROBADO',
    REPROBADO = 'REPROBADO',
    EN_CURSO = 'EN_CURSO',
    CONVALIDADO = 'CONVALIDADO',
}

@Entity('historial_academico')
@Unique(['usuario_id', 'asignatura_id', 'periodo'])
export class HistorialAcademico {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'varchar', length: 20, nullable: true, default: '2026/Otoño' })
  periodo: string;

    @Column({
        type: 'numeric',
        precision: 4,
        scale: 2,
        nullable: true,
        transformer: {
            to: (v: number | null) => v,
            from: (v: string | null) => (v === null ? null : parseFloat(v)),
        },
    })
    nota: number | null;

    @Column({ type: 'enum', enum: EstadoHistorial })
    estado: EstadoHistorial;

    @Column({ type: 'int', default: 1 })
    intento: number;

    @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
    created_at: Date;

    @Column({ name: 'usuario_id', type: 'int' })
    usuario_id: number;

    @ManyToOne(() => Usuario, {
        eager: true,
        nullable: false,
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'usuario_id' })
    usuario: Usuario;

    @Column({ name: 'asignatura_id', type: 'int' })
    asignatura_id: number;

    @ManyToOne(() => Asignatura, {
        eager: true,
        nullable: false,
        onDelete: 'RESTRICT',
    })
    @JoinColumn({ name: 'asignatura_id' })
    asignatura: Asignatura;

    @Column({ name: 'plan_estudio_id', type: 'int', nullable: true })
    plan_estudio_id: number | null;
    @ManyToOne(() => PlanEstudio, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'plan_estudio_id' })
    plan_estudio: PlanEstudio | null;
}
