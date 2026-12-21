import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { DataSource, Repository } from 'typeorm';
import {
  RoleName,
  SYSTEM_ROLE_PERMISSIONS,
} from '../auth/constants/roles.constant';
import { HistorialAcademico } from '../historial-academico/entities/historial-academico.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Rol } from '../roles/entities/rol.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { seedCohorteEstudiantes } from './seed-cohorte-estudiantes';
import { seedCorrelativas } from './seed-correlativas';
import { PlanCargado, seedMallas } from './seed-mallas';
import { seedRequisitosCreditos } from './seed-requisitos-creditos';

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
    await seedRequisitosCreditos(this.dataSource, this.logger);
    await this.assignPlanToDemoEstudiante(planesCargados);
    if (process.env.NODE_ENV !== 'test') {
      await seedCohorteEstudiantes(this.dataSource, this.logger);
    }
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

  private async assignPlanToDemoEstudiante(
    planesCargados: PlanCargado[],
  ): Promise<void> {
    const estudiante = await this.usuarioRepository.findOne({
      where: { email: 'estudiante@uaa.edu.py' },
    });
    if (!estudiante || estudiante.plan_estudio_id !== null) {
      return;
    }

    const historialRepo = this.dataSource.getRepository(HistorialAcademico);
    const historialConPlan = await historialRepo
      .createQueryBuilder('h')
      .where('h.usuario_id = :usuarioId', { usuarioId: estudiante.id })
      .andWhere('h.plan_estudio_id IS NOT NULL')
      .orderBy('h.id', 'ASC')
      .getOne();

    let targetPlanId: number | null = historialConPlan?.plan_estudio_id ?? null;

    if (targetPlanId === null) {
      const planCienciasComp = planesCargados.find((p) =>
        p.file.toLowerCase().includes('ciencias_computacion'),
      );
      if (planCienciasComp) {
        targetPlanId = planCienciasComp.planEstudioId;
      }
    }

    if (targetPlanId === null) {
      const planRepo = this.dataSource.getRepository(PlanEstudio);
      const planMatch = await planRepo
        .createQueryBuilder('p')
        .innerJoinAndSelect('p.carrera', 'c')
        .where('LOWER(c.nombre) LIKE :pattern', {
          pattern: '%ciencias de la computaci%',
        })
        .orWhere('LOWER(p.nombre_plan) LIKE :pattern', {
          pattern: '%ciencias de la computaci%',
        })
        .orderBy('p.vigente', 'DESC')
        .addOrderBy('p.id', 'ASC')
        .getOne();

      targetPlanId = planMatch?.id ?? null;
    }

    if (targetPlanId !== null) {
      this.logger.log(
        `Asignando plan_estudio_id=${targetPlanId} al estudiante demo (${estudiante.email})`,
      );
      await this.usuarioRepository.update(estudiante.id, {
        plan_estudio_id: targetPlanId,
      });
    }
  }
}
