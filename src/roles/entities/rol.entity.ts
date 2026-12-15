import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import type { RolePermissions } from '../../auth/constants/roles.constant';
import { Usuario } from '../../usuarios/entities/usuario.entity';

@Entity('roles')
export class Rol {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 50, unique: true })
  nombre: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  descripcion: string | null;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @Column({ name: 'es_sistema', type: 'boolean', default: false })
  es_sistema: boolean;

  @Column({ type: 'jsonb', nullable: true })
  permisos: RolePermissions | null;

  @OneToMany(() => Usuario, (usuario) => usuario.rol)
  usuarios: Usuario[];
}
