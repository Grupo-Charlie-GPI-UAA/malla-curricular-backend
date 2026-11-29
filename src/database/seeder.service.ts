import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { DataSource, Repository } from 'typeorm';
import { Rol } from '../roles/entities/rol.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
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
    const rolAdmin = await this.seedRoles();
    await this.seedAdminUser(rolAdmin);
    await seedMallas(this.dataSource, this.logger);
  }

  private async seedRoles(): Promise<Rol> {
    const rolesIniciales = [
      {
        nombre: 'ADMIN',
        descripcion: 'Administrador general del sistema',
      },
      {
        nombre: 'DIRECTOR',
        descripcion: 'Director de carrera / coordinación académica',
      },
      {
        nombre: 'ESTUDIANTE',
        descripcion: 'Estudiante de la UAA con acceso de consulta',
      },
    ];

    for (const data of rolesIniciales) {
      const existe = await this.rolRepository.findOne({
        where: { nombre: data.nombre },
      });
      if (!existe) {
        this.logger.log(`Insertando rol inicial: ${data.nombre}`);
        await this.rolRepository.save(
          this.rolRepository.create({
            nombre: data.nombre,
            descripcion: data.descripcion,
            activo: true,
          }),
        );
      }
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
    const adminExistente = await this.usuarioRepository.findOne({
      where: { email: 'admin@uaa.edu.py' },
    });
    if (adminExistente) {
      return;
    }

    this.logger.log(
      'Insertando usuario administrador inicial (admin@uaa.edu.py)...',
    );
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
}
