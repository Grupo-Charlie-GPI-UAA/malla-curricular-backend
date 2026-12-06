import { BadRequestException , ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EstadoHistorial, HistorialAcademico } from './entities/historial-academico.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { CreateHistorialAcademicoDto } from './dto/create-historial-academico.dto';
import { UpdateHistorialAcademicoDto } from './dto/update-historial-academico.dto';

@Injectable()
export class HistorialAcademicoService {
  constructor(
    @InjectRepository(HistorialAcademico)
    private repo: Repository<HistorialAcademico>,
    @InjectRepository(Usuario)
    private usuarios: Repository<Usuario>,
    @InjectRepository(Asignatura)
    private asignaturas: Repository<Asignatura>,
  ) { }

  async create(dto: CreateHistorialAcademicoDto) {
    if (!(await this.usuarios.existsBy({ id: dto.usuario_id })))
      throw new NotFoundException('El usuario no existe');
    if (!(await this.asignaturas.existsBy({ id: dto.asignatura_id })))
      throw new NotFoundException('La asignatura no existe');

    // AQUÍ irá la validación de prerrequisitos y créditos (Módulo 4)

    try {
      const creado = await this.repo.save(
        this.repo.create({ ...dto, intento: dto.intento ?? 1 }),
      );
      return this.findOne(creado.id);
    } catch (e) {
      if ((e as { code?: string }).code === '23505')
        throw new ConflictException('Ya existe ese registro para el periodo');
      throw e;
    }
  }

  findAll(usuario_id?: number, periodo?: string, estado?: EstadoHistorial) {
    return this.repo.find({
      where: {
        ...(usuario_id && { usuario_id }),
        ...(periodo && { periodo }),
        ...(estado && { estado }),
      },
      order: { periodo: 'ASC', id: 'ASC' },
    });
  }

  async findOne(id: number) {
    const h = await this.repo.findOneBy({ id });
    if (!h) throw new NotFoundException('Registro no encontrado');
    return h;
  }

  async update(id: number, dto: UpdateHistorialAcademicoDto) {
    await this.findOne(id);
    await this.repo.update(id, dto);
    return this.findOne(id);
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.repo.delete(id);
    return { message: 'Registro eliminado', id };
  }
  async importar(filas: any[]) {
    if (!Array.isArray(filas))
      throw new BadRequestException('El archivo debe contener una lista de registros');

    const resultado = {
      total: filas.length,
      importados: 0,
      rechazados: [] as { fila: number; motivo: string }[],
    };

    for (let i = 0; i < filas.length; i++) {
      const f = filas[i];
      const fila = i + 1;
      const rechazar = (motivo: string) => resultado.rechazados.push({ fila, motivo });

      if (!f?.email || !f?.codigo_asignatura || !f?.periodo || !f?.estado) {
        rechazar('Faltan campos obligatorios');
        continue;
      }
      if (!/^\d{4}-[12]$/.test(f.periodo)) {
        rechazar('Periodo inválido (ej: 2026-1)');
        continue;
      }
      if (!Object.values(EstadoHistorial).includes(f.estado)) {
        rechazar('Estado inválido');
        continue;
      }
      if (f.nota != null && (typeof f.nota !== 'number' || f.nota < 0 || f.nota > 5)) {
        rechazar('Nota inválida');
        continue;
      }

      const usuario = await this.usuarios.findOneBy({ email: f.email });
      if (!usuario) {
        rechazar(`Usuario no encontrado: ${f.email}`);
        continue;
      }

      const asignatura = await this.asignaturas.findOneBy({ codigo: f.codigo_asignatura });
      if (!asignatura) {
        rechazar(`Asignatura no encontrada: ${f.codigo_asignatura}`);
        continue;
      }

      const existe = await this.repo.existsBy({
        usuario_id: usuario.id,
        asignatura_id: asignatura.id,
        periodo: f.periodo,
      });
      if (existe) {
        rechazar('Registro duplicado para ese periodo');
        continue;
      }

      // AQUÍ irá la validación de prerrequisitos y créditos (Módulo 4)

      await this.repo.save(
        this.repo.create({
          usuario_id: usuario.id,
          asignatura_id: asignatura.id,
          periodo: f.periodo,
          nota: f.nota ?? null,
          estado: f.estado,
          intento: f.intento ?? 1,
        }),
      );
      resultado.importados++;
    }
    return resultado;
  }





}