import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { Carrera } from '../carreras/entities/carrera.entity';
import { Facultad } from '../facultades/entities/facultad.entity';
import {
  PlanAsignatura,
  TipoPlanAsignatura,
} from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Rol } from '../roles/entities/rol.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';

@Injectable()
export class SeederService implements OnModuleInit {
  private readonly logger = new Logger(SeederService.name);

  constructor(
    @InjectRepository(Rol)
    private readonly rolRepository: Repository<Rol>,
    @InjectRepository(Usuario)
    private readonly usuarioRepository: Repository<Usuario>,
    @InjectRepository(Facultad)
    private readonly facultadRepository: Repository<Facultad>,
    @InjectRepository(Carrera)
    private readonly carreraRepository: Repository<Carrera>,
    @InjectRepository(PlanEstudio)
    private readonly planEstudioRepository: Repository<PlanEstudio>,
    @InjectRepository(Asignatura)
    private readonly asignaturaRepository: Repository<Asignatura>,
    @InjectRepository(PlanAsignatura)
    private readonly planAsignaturaRepository: Repository<PlanAsignatura>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.seed();
  }

  private async seed(): Promise<void> {
    const rolAdmin = await this.seedRoles();
    await this.seedAdminUser(rolAdmin);
    const facultad = await this.seedFacultad();
    const carrera = await this.seedCarrera(facultad);
    const planEstudio = await this.seedPlanEstudio(carrera);
    const asignaturas = await this.seedAsignaturas();
    await this.seedPlanAsignaturas(planEstudio, asignaturas);
  }

  private async seedRoles(): Promise<Rol> {
    const count = await this.rolRepository.count();
    if (count === 0) {
      this.logger.log('Insertando roles iniciales (ADMIN, DIRECTOR, ESTUDIANTE)...');
      await this.rolRepository.save([
        this.rolRepository.create({
          nombre: 'ADMIN',
          descripcion: 'Administrador general del sistema',
          activo: true,
        }),
        this.rolRepository.create({
          nombre: 'DIRECTOR',
          descripcion: 'Director de carrera / coordinación académica',
          activo: true,
        }),
        this.rolRepository.create({
          nombre: 'ESTUDIANTE',
          descripcion: 'Estudiante de la UAA con acceso de consulta',
          activo: true,
        }),
      ]);
    }

    const rolAdmin = await this.rolRepository.findOne({
      where: { nombre: 'ADMIN' },
    });
    if (!rolAdmin) {
      return this.rolRepository.save(
        this.rolRepository.create({
          nombre: 'ADMIN',
          descripcion: 'Administrador general del sistema',
          activo: true,
        }),
      );
    }
    return rolAdmin;
  }

  private async seedAdminUser(rolAdmin: Rol): Promise<void> {
    const count = await this.usuarioRepository.count();
    if (count > 0) {
      return;
    }

    this.logger.log('Insertando usuario administrador inicial (admin@uaa.edu.py)...');
    const password_hash = await bcrypt.hash('admin123', 10);

    await this.usuarioRepository.save(
      this.usuarioRepository.create({
        nombre_completo: 'Administrador UAA',
        ci: '1000001',
        email: 'admin@uaa.edu.py',
        password_hash,
        activo: true,
        rol_id: rolAdmin.id,
        rol: rolAdmin,
      }),
    );
  }

  private async seedFacultad(): Promise<Facultad> {
    const count = await this.facultadRepository.count();
    if (count === 0) {
      this.logger.log('Insertando facultad de ejemplo (FACYT)...');
      return this.facultadRepository.save(
        this.facultadRepository.create({
          codigo: 'FACYT',
          nombre: 'Facultad de Ciencias y Tecnología',
          activo: true,
        }),
      );
    }

    const existente = await this.facultadRepository.findOne({
      where: { codigo: 'FACYT' },
    });
    if (existente) {
      return existente;
    }

    const [primera] = await this.facultadRepository.find({
      order: { id: 'ASC' },
      take: 1,
    });
    return primera;
  }

  private async seedCarrera(facultad: Facultad): Promise<Carrera> {
    const count = await this.carreraRepository.count();
    if (count === 0) {
      this.logger.log('Insertando carrera de ejemplo (Ingeniería Informática - INF)...');
      return this.carreraRepository.save(
        this.carreraRepository.create({
          codigo: 'INF',
          nombre: 'Ingeniería Informática',
          titulo_otorgado: 'Ingeniero en Informática',
          duracion_semestres: 10,
          activo: true,
          facultad_id: facultad.id,
          facultad,
        }),
      );
    }

    const existente = await this.carreraRepository.findOne({
      where: { codigo: 'INF' },
    });
    if (existente) {
      return existente;
    }

    const [primera] = await this.carreraRepository.find({
      order: { id: 'ASC' },
      take: 1,
    });
    return primera;
  }

  private async seedPlanEstudio(carrera: Carrera): Promise<PlanEstudio> {
    const count = await this.planEstudioRepository.count();
    if (count === 0) {
      this.logger.log('Insertando plan de estudios vigente (Plan 2024 - Res. 001/2024)...');
      return this.planEstudioRepository.save(
        this.planEstudioRepository.create({
          codigo_resolucion: 'Res. 001/2024',
          anio_vigencia: 2024,
          nombre_plan: 'Plan 2024',
          total_creditos: 240,
          vigente: true,
          carrera_id: carrera.id,
          carrera,
        }),
      );
    }

    const [primero] = await this.planEstudioRepository.find({
      order: { id: 'ASC' },
      take: 1,
    });
    return primero;
  }

  private async seedAsignaturas(): Promise<Asignatura[]> {
    const count = await this.asignaturaRepository.count();
    if (count > 0) {
      return this.asignaturaRepository.find({ order: { id: 'ASC' }, take: 6 });
    }

    this.logger.log('Insertando 6 asignaturas de ejemplo...');
    const asignaturasIniciales: Array<Partial<Asignatura>> = [
      {
        codigo: 'INF101',
        nombre: 'Algoritmos y Programación I',
        creditos: 5,
        horas_teoricas: 3,
        horas_practicas: 4,
        activo: true,
      },
      {
        codigo: 'MAT101',
        nombre: 'Cálculo I',
        creditos: 5,
        horas_teoricas: 4,
        horas_practicas: 2,
        activo: true,
      },
      {
        codigo: 'INF102',
        nombre: 'Introducción a la Informática',
        creditos: 4,
        horas_teoricas: 3,
        horas_practicas: 2,
        activo: true,
      },
      {
        codigo: 'INF201',
        nombre: 'Estructuras de Datos',
        creditos: 5,
        horas_teoricas: 3,
        horas_practicas: 4,
        activo: true,
      },
      {
        codigo: 'MAT201',
        nombre: 'Álgebra Lineal',
        creditos: 4,
        horas_teoricas: 3,
        horas_practicas: 2,
        activo: true,
      },
      {
        codigo: 'INF202',
        nombre: 'Base de Datos I',
        creditos: 5,
        horas_teoricas: 3,
        horas_practicas: 4,
        activo: true,
      },
    ];

    return this.asignaturaRepository.save(
      asignaturasIniciales.map((a) => this.asignaturaRepository.create(a)),
    );
  }

  private async seedPlanAsignaturas(
    planEstudio: PlanEstudio,
    asignaturas: Asignatura[],
  ): Promise<void> {
    const count = await this.planAsignaturaRepository.count();
    if (count > 0 || asignaturas.length === 0) {
      return;
    }

    this.logger.log(
      'Vinculando 6 asignaturas en Semestre 1 y Semestre 2 dentro de plan_asignaturas...',
    );

    const distribucion = [
      { asignatura: asignaturas[0], numero_semestre: 1, orden: 1 },
      { asignatura: asignaturas[1], numero_semestre: 1, orden: 2 },
      { asignatura: asignaturas[2], numero_semestre: 1, orden: 3 },
      { asignatura: asignaturas[3], numero_semestre: 2, orden: 1 },
      { asignatura: asignaturas[4], numero_semestre: 2, orden: 2 },
      { asignatura: asignaturas[5], numero_semestre: 2, orden: 3 },
    ].filter((item) => Boolean(item.asignatura));

    await this.planAsignaturaRepository.save(
      distribucion.map((item) =>
        this.planAsignaturaRepository.create({
          numero_semestre: item.numero_semestre,
          tipo: TipoPlanAsignatura.OBLIGATORIA,
          orden: item.orden,
          plan_estudio_id: planEstudio.id,
          plan_estudio: planEstudio,
          asignatura_id: item.asignatura.id,
          asignatura: item.asignatura,
        }),
      ),
    );
  }
}
