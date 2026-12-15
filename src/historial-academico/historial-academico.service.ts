import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { RoleName } from '../auth/constants/roles.constant';
import { EstadoHistorial, HistorialAcademico } from './entities/historial-academico.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import { RequisitoCreditos } from '../prerrequisitos/entities/requisito-creditos.entity';
import {
  CreateHistorialAcademicoDto,
  PERIODO_HISTORIAL_REGEX,
} from './dto/create-historial-academico.dto';
import { UpdateHistorialAcademicoDto } from './dto/update-historial-academico.dto';


const ESTADOS_APROBADOS = [EstadoHistorial.APROBADO, EstadoHistorial.CONVALIDADO];

@Injectable()
export class HistorialAcademicoService {
  constructor(
    @InjectRepository(HistorialAcademico)
    private repo: Repository<HistorialAcademico>,
    @InjectRepository(Usuario)
    private usuarios: Repository<Usuario>,
    @InjectRepository(Asignatura)
    private asignaturas: Repository<Asignatura>,
    @InjectRepository(PlanEstudio)
    private planes: Repository<PlanEstudio>,
    @InjectRepository(PlanAsignatura)
    private planAsignaturas: Repository<PlanAsignatura>,
    @InjectRepository(Correlativa)
    private correlativas: Repository<Correlativa>,
    @InjectRepository(RequisitoCreditos)
    private requisitosCreditos: Repository<RequisitoCreditos>,
  ) { }

  private async validarRequisitos(
    usuarioId: number,
    asignaturaId: number,
    planId: number,
  ): Promise<string | null> {
    if (!(await this.planes.existsBy({ id: planId })))
      return 'El plan de estudio no existe';

    const filasPlan = await this.planAsignaturas.find({
      where: { plan_estudio_id: planId, asignatura_id: asignaturaId },
      loadEagerRelations: false,
    });
    if (filasPlan.length === 0)
      return 'La asignatura no pertenece a ese plan de estudio';
    const planAsigIds = filasPlan.map((f) => f.id);

    const correlativas = await this.correlativas.find({
      where: { plan_asignatura_id: In(planAsigIds) },
    });
    if (correlativas.length > 0) {
      const filasRequisito = await this.planAsignaturas.find({
        where: { id: In(correlativas.map((c) => c.requisito_plan_asignatura_id)) },
        loadEagerRelations: false,
      });
      const requisitoAsigIds = filasRequisito
        .map((f) => f.asignatura_id)
        .filter((id): id is number => id !== null);

      if (requisitoAsigIds.length > 0) {
        const aprobadas = await this.repo.find({
          where: {
            usuario_id: usuarioId,
            asignatura_id: In(requisitoAsigIds),
            estado: In(ESTADOS_APROBADOS),
          },
          loadEagerRelations: false,
        });
        const aprobadasIds = new Set(aprobadas.map((a) => a.asignatura_id));
        const faltantes = requisitoAsigIds.filter((id) => !aprobadasIds.has(id));
        if (faltantes.length > 0) {
          const asigs = await this.asignaturas.findBy({ id: In(faltantes) });
          return `Falta aprobar: ${asigs.map((a) => a.codigo).join(', ')}`;
        }
      }
    }

    const requisitos = await this.requisitosCreditos.find({
      where: { plan_asignatura_id: In(planAsigIds) },
    });
    if (requisitos.length > 0) {
      const minimos = Math.max(...requisitos.map((r) => r.creditos_minimos));
      const filas = await this.repo
        .createQueryBuilder('h')
        .innerJoin('h.asignatura', 'a')
        .select('h.asignatura_id', 'asignatura_id')
        .addSelect('a.creditos', 'creditos')
        .where('h.usuario_id = :usuarioId', { usuarioId })
        .andWhere('h.estado IN (:...estados)', { estados: ESTADOS_APROBADOS })
        .getRawMany<{ asignatura_id: number; creditos: number }>();

      const creditosPorAsignatura = new Map<number, number>();
      for (const f of filas) creditosPorAsignatura.set(f.asignatura_id, Number(f.creditos));
      const total = [...creditosPorAsignatura.values()].reduce((s, c) => s + c, 0);

      if (total < minimos)
        return `Créditos insuficientes: tiene ${total} y necesita ${minimos}`;
    }

    return null;
  }

  normalizarNotaYEstado(
    estado: EstadoHistorial,
    nota: number | null | undefined,
  ): { estado: EstadoHistorial; nota: number | null } {
    if (estado === EstadoHistorial.EN_CURSO) {
      return { estado: EstadoHistorial.EN_CURSO, nota: null };
    }

    const notaNumerica =
      nota !== null && nota !== undefined && !Number.isNaN(Number(nota))
        ? Number(nota)
        : null;

    if (estado === EstadoHistorial.CONVALIDADO) {
      return { estado: EstadoHistorial.CONVALIDADO, nota: notaNumerica };
    }

    if (notaNumerica !== null && notaNumerica >= 0 && notaNumerica <= 5) {
      return {
        estado:
          notaNumerica >= 2
            ? EstadoHistorial.APROBADO
            : EstadoHistorial.REPROBADO,
        nota: notaNumerica,
      };
    }

    return { estado, nota: notaNumerica };
  }

  async create(dto: CreateHistorialAcademicoDto) {
    if (!(await this.usuarios.existsBy({ id: dto.usuario_id })))
      throw new NotFoundException('El usuario no existe');
    if (!(await this.asignaturas.existsBy({ id: dto.asignatura_id })))
      throw new NotFoundException('La asignatura no existe');

    const error = await this.validarRequisitos(
      dto.usuario_id,
      dto.asignatura_id,
      dto.plan_estudio_id,
    );
    if (error) throw new BadRequestException(error);

    const { estado, nota } = this.normalizarNotaYEstado(dto.estado, dto.nota);

    try {
      const creado = await this.repo.save(
        this.repo.create({
          usuario_id: dto.usuario_id,
          asignatura_id: dto.asignatura_id,
          plan_estudio_id: dto.plan_estudio_id,
          periodo: dto.periodo,
          nota,
          estado,
          intento: dto.intento ?? 1,
        }),
      );
      return this.findOne(creado.id);
    } catch (e: any) {
      if (e?.code === '23505')
        throw new ConflictException('Ya existe ese registro para el periodo');
      throw e;
    }
  }

  private isEstudiante(actor?: Usuario): boolean {
    const roleName =
      typeof actor?.rol === 'string' ? actor.rol : actor?.rol?.nombre;
    return roleName?.trim().toUpperCase() === String(RoleName.ESTUDIANTE);
  }

  findAll(
    usuario_id?: number,
    periodo?: string,
    estado?: EstadoHistorial,
    actor?: Usuario,
  ) {
    const effectiveUsuarioId = this.isEstudiante(actor)
      ? actor!.id
      : usuario_id;

    return this.repo.find({
      where: {
        ...(effectiveUsuarioId !== undefined && {
          usuario_id: effectiveUsuarioId,
        }),
        ...(periodo && { periodo }),
        ...(estado && { estado }),
      },
      order: { periodo: 'ASC', id: 'ASC' },
    });
  }

  async findOne(id: number, actor?: Usuario) {
    const h = await this.repo.findOneBy({ id });
    if (!h) throw new NotFoundException('Registro no encontrado');
    if (this.isEstudiante(actor) && h.usuario_id !== actor!.id) {
      throw new ForbiddenException(
        'No tiene permisos para consultar el historial de otro estudiante',
      );
    }
    return h;
  }

  async update(id: number, dto: UpdateHistorialAcademicoDto) {
    const existente = await this.findOne(id);
    const payload: Partial<HistorialAcademico> = {};

    if (dto.usuario_id !== undefined) payload.usuario_id = dto.usuario_id;
    if (dto.asignatura_id !== undefined) payload.asignatura_id = dto.asignatura_id;
    if (dto.plan_estudio_id !== undefined) payload.plan_estudio_id = dto.plan_estudio_id;
    if (dto.periodo !== undefined) payload.periodo = dto.periodo;
    if (dto.intento !== undefined) payload.intento = dto.intento;

    if (dto.estado !== undefined || dto.nota !== undefined) {
      if (dto.estado === EstadoHistorial.EN_CURSO) {
        payload.estado = EstadoHistorial.EN_CURSO;
        payload.nota = null;
      } else if (
        dto.estado === EstadoHistorial.CONVALIDADO ||
        (dto.estado === undefined &&
          existente.estado === EstadoHistorial.CONVALIDADO)
      ) {
        payload.estado = EstadoHistorial.CONVALIDADO;
        payload.nota = dto.nota !== undefined ? dto.nota : existente.nota;
      } else {
        const notaEfectiva =
          dto.nota !== undefined ? dto.nota : existente.nota;
        const estadoBase =
          dto.estado ??
          (existente.estado === EstadoHistorial.EN_CURSO &&
          notaEfectiva !== null
            ? EstadoHistorial.APROBADO
            : existente.estado);
        const normalizado = this.normalizarNotaYEstado(
          estadoBase,
          notaEfectiva,
        );
        payload.estado = normalizado.estado;
        payload.nota = normalizado.nota;
      }
    }

    try {
      await this.repo.update(id, payload);
    } catch (error) {
      const pgError = error as {
        code?: string;
        driverError?: { code?: string };
      };
      if (pgError.code === '23505' || pgError.driverError?.code === '23505') {
        throw new ConflictException(
          'Ya existe un registro de historial académico para ese estudiante, asignatura y período',
        );
      }
      throw error;
    }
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
      if (!Number.isInteger(f.plan_estudio_id)) {
        rechazar('plan_estudio_id es obligatorio y debe ser un número entero');
        continue;
      }
      if (!PERIODO_HISTORIAL_REGEX.test(f.periodo)) {
        rechazar('Periodo inválido (ej: 2026/Otoño, 2026/Primavera o 2026-1)');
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

      const error = await this.validarRequisitos(usuario.id, asignatura.id, f.plan_estudio_id);
      if (error) {
        rechazar(error);
        continue;
      }

      const { estado, nota } = this.normalizarNotaYEstado(f.estado, f.nota);

      await this.repo.save(
        this.repo.create({
          usuario_id: usuario.id,
          asignatura_id: asignatura.id,
          plan_estudio_id: f.plan_estudio_id,
          periodo: f.periodo,
          nota,
          estado,
          intento: f.intento ?? 1,
        }),
      );
      resultado.importados++;
    }
    return resultado;
  }
}