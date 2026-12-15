import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { DataSource, Repository } from 'typeorm';
import {
  RoleName,
  SYSTEM_ROLE_PERMISSIONS,
} from '../auth/constants/roles.constant';
import { Rol } from '../roles/entities/rol.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { seedCorrelativas } from './seed-correlativas';
import { seedMallas } from './seed-mallas';

@Injectable()
export class SeederService implements OnModuleInit {
  private readonly logger = new Logger(SeederService.name);

  constructor(
    @InjectRepository(Rol)
    private readonly rolRepository: Repository<Rol>,
    @InjectRepository(Usuario)
    private readonly usuarioRepository: Repository<Usuario>,
    private readonly dataSource: DataSource,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.seed();
  }

  private async seed(): Promise<void> {
    const rolesMap = await this.seedRoles();
    await this.seedUsers(rolesMap);
    const { planesCargados } = await seedMallas(this.dataSource, this.logger);
    await seedCorrelativas(this.dataSource, planesCargados, this.logger);
  }

  private async seedRoles(): Promise<Map<RoleName, Rol>> {
    const rolesIniciales: Array<{ nombre: RoleName; descripcion: string }> = [
      {
        nombre: RoleName.ADMIN,
        descripcion: 'Administrador general del sistema con control total',
      },
      {
        nombre: RoleName.COORDINADOR,
        descripcion:
          'Coordinador académico con gestión de estructura académica y mallas',
      },
      {
        nombre: RoleName.SECRETARIA,
        descripcion:
          'Secretaría académica con gestión de usuarios no administradores y consulta',
      },
      {
        nombre: RoleName.DOCENTE,
        descripcion: 'Docente universitario con acceso de consulta académica',
      },
      {
        nombre: RoleName.ESTUDIANTE,
        descripcion: 'Estudiante de la UAA con acceso de consulta académica',
      },
    ];

    const rolesMap = new Map<RoleName, Rol>();

    for (const data of rolesIniciales) {
      const permisosEsperados = { ...SYSTEM_ROLE_PERMISSIONS[data.nombre] };
      let rol = await this.rolRepository.findOne({
        where: { nombre: data.nombre },
      });
      if (!rol) {
        this.logger.log(`Insertando rol inicial del sistema: ${data.nombre}`);
        rol = await this.rolRepository.save(
          this.rolRepository.create({
            nombre: data.nombre,
            descripcion: data.descripcion,
            activo: true,
            es_sistema: true,
            permisos: permisosEsperados,
          }),
        );
      } else {
        const permisosActuales = JSON.stringify(rol.permisos ?? null);
        const permisosObjetivo = JSON.stringify(permisosEsperados);
        if (rol.es_sistema !== true || permisosActuales !== permisosObjetivo) {
          this.logger.log(
            `Sincronizando permisos del rol base del sistema: ${data.nombre}`,
          );
          rol.es_sistema = true;
          rol.permisos = permisosEsperados;
          rol = await this.rolRepository.save(rol);
        }
      }
      rolesMap.set(data.nombre, rol);
    }

    return rolesMap;
  }

  private async seedUsers(rolesMap: Map<RoleName, Rol>): Promise<void> {
    const usuariosIniciales: Array<{
      nombre_completo: string;
      ci: string;
      email: string;
      password: string;
      rol: RoleName;
    }> = [
      {
        nombre_completo: 'Administrador UAA',
        ci: '1000001',
        email: 'admin@uaa.edu.py',
        password: 'admin123',
        rol: RoleName.ADMIN,
      },
      {
        nombre_completo: 'Coordinador Académico UAA',
        ci: '1000002',
        email: 'coordinador@uaa.edu.py',
        password: 'Uaa2026*',
        rol: RoleName.COORDINADOR,
      },
      {
        nombre_completo: 'Secretaría Académica UAA',
        ci: '1000003',
        email: 'secretaria@uaa.edu.py',
        password: 'Uaa2026*',
        rol: RoleName.SECRETARIA,
      },
      {
        nombre_completo: 'Docente Universitario UAA',
        ci: '1000004',
        email: 'docente@uaa.edu.py',
        password: 'Uaa2026*',
        rol: RoleName.DOCENTE,
      },
      {
        nombre_completo: 'Estudiante UAA',
        ci: '1000005',
        email: 'estudiante@uaa.edu.py',
        password: 'Uaa2026*',
        rol: RoleName.ESTUDIANTE,
      },
    ];

    for (const data of usuariosIniciales) {
      const existente = await this.usuarioRepository.findOne({
        where: [{ email: data.email }, { ci: data.ci }],
      });
      if (existente) {
        continue;
      }

      const rol = rolesMap.get(data.rol);
      if (!rol) {
        continue;
      }

      this.logger.log(
        `Insertando usuario inicial: ${data.email} (rol ${data.rol})`,
      );
      const password_hash = await bcrypt.hash(data.password, 10);

      await this.usuarioRepository.save(
        this.usuarioRepository.create({
          nombre_completo: data.nombre_completo,
          ci: data.ci,
          email: data.email,
          password_hash,
          activo: true,
          rol_id: rol.id,
          rol,
        }),
      );
    }
  }
}
