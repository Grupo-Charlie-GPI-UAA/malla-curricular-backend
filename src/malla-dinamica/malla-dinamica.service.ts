import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { RoleName } from '../auth/constants/roles.constant';
import {
  EstadoHistorial,
  HistorialAcademico,
} from '../historial-academico/entities/historial-academico.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import { RequisitoCreditos } from '../prerrequisitos/entities/requisito-creditos.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { SimularMallaDto } from './dto/simular-malla.dto';
import {
  CarreraResumen,
  EstadoMalla,
  EstadoSimulacion,
  MallaDinamicaResponse,
  MateriaMallaDinamica,
  MateriaReferencia,
  MateriaSimulada,
  PlanResumen,
  SimulacionMallaResponse,
} from './interfaces/malla-dinamica.interface';

const PRIORIDAD_HISTORIAL: Record<EstadoHistorial, number> = {
  [EstadoHistorial.REPROBADO]: 1,
  [EstadoHistorial.EN_CURSO]: 2,
  [EstadoHistorial.CONVALIDADO]: 3,
  [EstadoHistorial.APROBADO]: 4,
};

export interface EstructuraPlanCargada {
  plan: PlanEstudio;
  planResumen: PlanResumen;
  carreraResumen: CarreraResumen | null;
  planAsignaturas: PlanAsignatura[];
  correlativasPorPa: Map<number, MateriaReferencia[]>;
  desbloqueaPorPa: Map<number, MateriaReferencia[]>;
  creditosMinimosPorPa: Map<number, number>;
  creditosTotales: number;
  correlativasCount: number;
  requisitosCreditosCount: number;
}

@Injectable()
export class MallaDinamicaService {
  constructor(
    @InjectRepository(PlanEstudio)
    private readonly planEstudioRepository: Repository<PlanEstudio>,
    @InjectRepository(PlanAsignatura)
    private readonly planAsignaturaRepository: Repository<PlanAsignatura>,
    @InjectRepository(Correlativa)
    private readonly correlativaRepository: Repository<Correlativa>,
    @InjectRepository(RequisitoCreditos)
    private readonly requisitoCreditosRepository: Repository<RequisitoCreditos>,
    @InjectRepository(HistorialAcademico)
    private readonly historialRepository: Repository<HistorialAcademico>,
    @InjectRepository(Usuario)
    private readonly usuarioRepository: Repository<Usuario>,
  ) {}

  private getRoleName(actor?: Usuario & { rol_nombre?: string }): string {
    const roleName =
      actor?.rol_nombre ??
      (typeof actor?.rol === 'string' ? actor.rol : actor?.rol?.nombre);
    return roleName?.trim().toUpperCase() ?? '';
  }

  isEstudiante(actor?: Usuario & { rol_nombre?: string }): boolean {
    return this.getRoleName(actor) === String(RoleName.ESTUDIANTE);
  }

  isDocente(actor?: Usuario & { rol_nombre?: string }): boolean {
    return this.getRoleName(actor) === String(RoleName.DOCENTE);
  }

  async cargarEstructuraPlan(
    planEstudioId: number,
  ): Promise<EstructuraPlanCargada> {
    const plan = await this.planEstudioRepository.findOne({
      where: { id: planEstudioId },
      relations: { carrera: { facultad: true } },
    });

    if (!plan) {
      throw new NotFoundException(
        `Plan de estudios con id ${planEstudioId} no encontrado`,
      );
    }

    const planAsignaturasRaw = await this.planAsignaturaRepository.find({
      where: { plan_estudio_id: planEstudioId },
      relations: { asignatura: true },
      order: {
        numero_semestre: 'ASC',
        orden: 'ASC',
        id: 'ASC',
      },
    });

    const planAsignaturas = [...planAsignaturasRaw].sort(
      (a, b) =>
        a.numero_semestre - b.numero_semestre ||
        a.orden - b.orden ||
        a.id - b.id,
    );

    const paIds = planAsignaturas.map((pa) => pa.id);
    const paById = new Map<number, PlanAsignatura>(
      planAsignaturas.map((pa) => [pa.id, pa]),
    );
    const ordenIndex = new Map<number, number>(
      planAsignaturas.map((pa, index) => [pa.id, index]),
    );

    const [correlativas, requisitosCreditos] =
      paIds.length > 0
        ? await Promise.all([
            this.correlativaRepository.find({
              where: { plan_asignatura_id: In(paIds) },
            }),
            this.requisitoCreditosRepository.find({
              where: { plan_asignatura_id: In(paIds) },
            }),
          ])
        : [[], []];

    const correlativasPorPa = new Map<number, MateriaReferencia[]>();
    const desbloqueaPorPa = new Map<number, MateriaReferencia[]>();

    for (const corr of correlativas) {
      const materia = paById.get(corr.plan_asignatura_id);
      const requisito = paById.get(corr.requisito_plan_asignatura_id);
      if (!materia || !requisito) {
        continue;
      }

      const listaReq = correlativasPorPa.get(materia.id) ?? [];
      listaReq.push(this.toMateriaReferencia(requisito));
      correlativasPorPa.set(materia.id, listaReq);

      const listaDesb = desbloqueaPorPa.get(requisito.id) ?? [];
      listaDesb.push(this.toMateriaReferencia(materia));
      desbloqueaPorPa.set(requisito.id, listaDesb);
    }

    const sortRefs = (refs: MateriaReferencia[]) =>
      refs.sort(
        (a, b) =>
          (ordenIndex.get(a.plan_asignatura_id) ?? 0) -
          (ordenIndex.get(b.plan_asignatura_id) ?? 0),
      );

    for (const refs of correlativasPorPa.values()) {
      sortRefs(refs);
    }
    for (const refs of desbloqueaPorPa.values()) {
      sortRefs(refs);
    }

    const creditosMinimosPorPa = new Map<number, number>();
    for (const req of requisitosCreditos) {
      creditosMinimosPorPa.set(req.plan_asignatura_id, req.creditos_minimos);
    }

    const sumaCreditosPlan = planAsignaturas.reduce(
      (acc, pa) => acc + (pa.asignatura?.creditos ?? 0),
      0,
    );
    const creditosTotales =
      plan.total_creditos > 0 ? plan.total_creditos : sumaCreditosPlan;

    const planResumen: PlanResumen = {
      id: plan.id,
      codigo_resolucion: plan.codigo_resolucion,
      anio_vigencia: plan.anio_vigencia,
      nombre_plan: plan.nombre_plan,
      total_creditos: plan.total_creditos,
      vigente: plan.vigente,
    };

    const carreraResumen: CarreraResumen | null = plan.carrera
      ? {
          id: plan.carrera.id,
          codigo: plan.carrera.codigo,
          nombre: plan.carrera.nombre,
          titulo_otorgado: plan.carrera.titulo_otorgado,
          duracion_semestres: plan.carrera.duracion_semestres,
          facultad: plan.carrera.facultad
            ? {
                id: plan.carrera.facultad.id,
                codigo: plan.carrera.facultad.codigo,
                nombre: plan.carrera.facultad.nombre,
              }
            : null,
        }
      : null;

    return {
      plan,
      planResumen,
      carreraResumen,
      planAsignaturas,
      correlativasPorPa,
      desbloqueaPorPa,
      creditosMinimosPorPa,
      creditosTotales,
      correlativasCount: correlativas.length,
      requisitosCreditosCount: requisitosCreditos.length,
    };
  }

  async getMisPlanes(actor: Usuario): Promise<PlanEstudio[]> {
    const [usuario, historial] = await Promise.all([
      this.usuarioRepository.findOne({
        where: { id: actor.id },
        loadEagerRelations: false,
      }),
      this.historialRepository.find({
        where: { usuario_id: actor.id },
        loadEagerRelations: false,
      }),
    ]);

    const principalPlanId =
      usuario?.plan_estudio_id ?? actor.plan_estudio_id ?? null;
    const planIds = new Set<number>();

    if (principalPlanId !== null) {
      planIds.add(principalPlanId);
    }

    const asignaturasSinPlan = new Set<number>();
    for (const h of historial) {
      if (h.plan_estudio_id !== null && h.plan_estudio_id !== undefined) {
        planIds.add(h.plan_estudio_id);
      } else {
        asignaturasSinPlan.add(h.asignatura_id);
      }
    }

    if (asignaturasSinPlan.size > 0) {
      const pas = await this.planAsignaturaRepository.find({
        where: { asignatura_id: In([...asignaturasSinPlan]) },
        loadEagerRelations: false,
      });
      for (const pa of pas) {
        planIds.add(pa.plan_estudio_id);
      }
    }

    if (planIds.size === 0) {
      return [];
    }

    const planes = await this.planEstudioRepository.find({
      where: { id: In([...planIds]) },
      relations: { carrera: { facultad: true } },
      order: { id: 'ASC' },
    });

    return [...planes].sort((a, b) => {
      if (principalPlanId !== null) {
        if (a.id === principalPlanId && b.id !== principalPlanId) return -1;
        if (b.id === principalPlanId && a.id !== principalPlanId) return 1;
      }
      return a.id - b.id;
    });
  }

  async getMallaPlan(
    planEstudioId: number,
    usuarioId?: number,
    actor?: Usuario,
  ): Promise<MallaDinamicaResponse> {
    let effectiveUsuarioId: number | undefined;
    if (this.isEstudiante(actor)) {
      effectiveUsuarioId = actor!.id;
    } else if (this.isDocente(actor)) {
      effectiveUsuarioId = undefined;
    } else {
      effectiveUsuarioId = usuarioId;
    }

    if (
      effectiveUsuarioId !== undefined &&
      effectiveUsuarioId !== actor?.id
    ) {
      const existeUsuario = await this.usuarioRepository.existsBy({
        id: effectiveUsuarioId,
      });
      if (!existeUsuario) {
        throw new NotFoundException(
          `Usuario con id ${effectiveUsuarioId} no encontrado`,
        );
      }
    }

    const estructura = await this.cargarEstructuraPlan(planEstudioId);

    const historial =
      effectiveUsuarioId !== undefined
        ? await this.historialRepository.find({
            where: { usuario_id: effectiveUsuarioId },
            order: { periodo: 'ASC', id: 'ASC' },
          })
        : [];

    const historialPorAsignatura =
      this.resolverHistorialPorAsignatura(historial);

    const aprobadasIds = new Set<number>();
    for (const [asignaturaId, registro] of historialPorAsignatura.entries()) {
      if (
        registro.estado === EstadoHistorial.APROBADO ||
        registro.estado === EstadoHistorial.CONVALIDADO
      ) {
        aprobadasIds.add(asignaturaId);
      }
    }

    const creditosAprobados = this.calcularCreditosAprobados(
      estructura.planAsignaturas,
      aprobadasIds,
    );
    const porcentajeAvance = this.calcularPorcentajeAvance(
      creditosAprobados,
      estructura.creditosTotales,
    );

    const materias: MateriaMallaDinamica[] = estructura.planAsignaturas.map(
      (pa) => {
        const correlativasRequeridas =
          estructura.correlativasPorPa.get(pa.id) ?? [];
        const desbloquea = estructura.desbloqueaPorPa.get(pa.id) ?? [];
        const creditosMinimos =
          estructura.creditosMinimosPorPa.get(pa.id) ?? null;
        const registro =
          pa.asignatura_id !== null
            ? historialPorAsignatura.get(pa.asignatura_id)
            : undefined;

        let estado: EstadoMalla;
        let motivosBloqueo: string[] = [];

        if (registro?.estado === EstadoHistorial.APROBADO) {
          estado = 'APROBADO';
        } else if (registro?.estado === EstadoHistorial.CONVALIDADO) {
          estado = 'CONVALIDADO';
        } else if (registro?.estado === EstadoHistorial.EN_CURSO) {
          estado = 'EN_CURSO';
        } else {
          // Sin historial o REPROBADO: se evalúan correlativas y créditos mínimos
          motivosBloqueo = this.evaluarMotivosBloqueo(
            correlativasRequeridas,
            creditosMinimos,
            aprobadasIds,
            creditosAprobados,
          );
          estado = motivosBloqueo.length > 0 ? 'BLOQUEADA' : 'HABILITADA';
        }

        return {
          plan_asignatura_id: pa.id,
          asignatura_id: pa.asignatura_id,
          codigo: pa.asignatura?.codigo ?? null,
          nombre: this.obtenerNombreMateria(pa),
          numero_semestre: pa.numero_semestre,
          tipo: pa.tipo,
          creditos: pa.asignatura?.creditos ?? 0,
          orden: pa.orden,
          correlativas_requeridas: correlativasRequeridas,
          desbloquea,
          creditos_minimos: creditosMinimos,
          estado,
          ultimo_estado_historial: registro?.estado ?? null,
          nota: registro?.nota ?? null,
          periodo: registro?.periodo ?? null,
          motivos_bloqueo: motivosBloqueo,
        };
      },
    );

    return {
      plan: estructura.planResumen,
      carrera: estructura.carreraResumen,
      usuario_id: effectiveUsuarioId ?? null,
      creditos_totales: estructura.creditosTotales,
      creditos_aprobados: creditosAprobados,
      porcentaje_avance: porcentajeAvance,
      materias,
    };
  }

  async simular(dto: SimularMallaDto): Promise<SimulacionMallaResponse> {
    // Simulación estrictamente en memoria: no lee ni modifica historial_academico
    const estructura = await this.cargarEstructuraPlan(dto.plan_estudio_id);
    const aprobadasSimuladasSet = new Set<number>(
      dto.asignaturas_aprobadas_ids,
    );

    const creditosSimulados = this.calcularCreditosAprobados(
      estructura.planAsignaturas,
      aprobadasSimuladasSet,
    );
    const porcentajeAvance = this.calcularPorcentajeAvance(
      creditosSimulados,
      estructura.creditosTotales,
    );

    let aprobadasSimuladas = 0;
    let habilitadas = 0;
    let bloqueadas = 0;

    const materias: MateriaSimulada[] = estructura.planAsignaturas.map((pa) => {
      const correlativasRequeridas =
        estructura.correlativasPorPa.get(pa.id) ?? [];
      const desbloquea = estructura.desbloqueaPorPa.get(pa.id) ?? [];
      const creditosMinimos =
        estructura.creditosMinimosPorPa.get(pa.id) ?? null;

      let estado: EstadoSimulacion;
      let motivosBloqueo: string[] = [];

      if (
        pa.asignatura_id !== null &&
        aprobadasSimuladasSet.has(pa.asignatura_id)
      ) {
        estado = 'APROBADO_SIMULADO';
        aprobadasSimuladas++;
      } else {
        motivosBloqueo = this.evaluarMotivosBloqueo(
          correlativasRequeridas,
          creditosMinimos,
          aprobadasSimuladasSet,
          creditosSimulados,
        );
        if (motivosBloqueo.length > 0) {
          estado = 'BLOQUEADA';
          bloqueadas++;
        } else {
          estado = 'HABILITADA';
          habilitadas++;
        }
      }

      return {
        plan_asignatura_id: pa.id,
        asignatura_id: pa.asignatura_id,
        codigo: pa.asignatura?.codigo ?? null,
        nombre: this.obtenerNombreMateria(pa),
        numero_semestre: pa.numero_semestre,
        tipo: pa.tipo,
        creditos: pa.asignatura?.creditos ?? 0,
        orden: pa.orden,
        correlativas_requeridas: correlativasRequeridas,
        desbloquea,
        creditos_minimos: creditosMinimos,
        estado,
        motivos_bloqueo: motivosBloqueo,
      };
    });

    return {
      plan: estructura.planResumen,
      carrera: estructura.carreraResumen,
      creditos_totales: estructura.creditosTotales,
      creditos_aprobados_simulados: creditosSimulados,
      porcentaje_avance: porcentajeAvance,
      resumen: {
        aprobadas_simuladas: aprobadasSimuladas,
        habilitadas,
        bloqueadas,
        total_materias: materias.length,
      },
      materias,
    };
  }

  resolverHistorialPorAsignatura(
    registros: HistorialAcademico[],
  ): Map<number, HistorialAcademico> {
    const ordenados = [...registros].sort(
      (a, b) =>
        a.periodo.localeCompare(b.periodo) ||
        (a.intento ?? 1) - (b.intento ?? 1) ||
        a.id - b.id,
    );

    const resultado = new Map<number, HistorialAcademico>();
    for (const registro of ordenados) {
      const actual = resultado.get(registro.asignatura_id);
      if (!actual) {
        resultado.set(registro.asignatura_id, registro);
        continue;
      }

      const prioNuevo = PRIORIDAD_HISTORIAL[registro.estado] ?? 0;
      const prioActual = PRIORIDAD_HISTORIAL[actual.estado] ?? 0;
      if (prioNuevo >= prioActual) {
        resultado.set(registro.asignatura_id, registro);
      }
    }

    return resultado;
  }

  private evaluarMotivosBloqueo(
    correlativasRequeridas: MateriaReferencia[],
    creditosMinimos: number | null,
    aprobadasIds: Set<number>,
    creditosAprobados: number,
  ): string[] {
    const motivos: string[] = [];

    for (const req of correlativasRequeridas) {
      if (req.asignatura_id === null || !aprobadasIds.has(req.asignatura_id)) {
        const identificador = req.codigo ?? req.nombre;
        motivos.push(`Falta aprobar: ${identificador}`);
      }
    }

    if (creditosMinimos !== null && creditosAprobados < creditosMinimos) {
      motivos.push(
        `Requiere ${creditosMinimos} créditos (tiene ${creditosAprobados})`,
      );
    }

    return motivos;
  }

  private calcularCreditosAprobados(
    planAsignaturas: PlanAsignatura[],
    aprobadasIds: Set<number>,
  ): number {
    const creditosPorAsignatura = new Map<number, number>();
    for (const pa of planAsignaturas) {
      if (
        pa.asignatura_id !== null &&
        pa.asignatura &&
        aprobadasIds.has(pa.asignatura_id) &&
        !creditosPorAsignatura.has(pa.asignatura_id)
      ) {
        creditosPorAsignatura.set(
          pa.asignatura_id,
          Number(pa.asignatura.creditos) || 0,
        );
      }
    }

    let total = 0;
    for (const creditos of creditosPorAsignatura.values()) {
      total += creditos;
    }
    return total;
  }

  private calcularPorcentajeAvance(
    creditosAprobados: number,
    creditosTotales: number,
  ): number {
    if (creditosTotales <= 0) {
      return 0;
    }
    const raw = (creditosAprobados / creditosTotales) * 100;
    return Number(Math.min(100, raw).toFixed(2));
  }

  private obtenerNombreMateria(pa: PlanAsignatura): string {
    return (
      pa.asignatura?.nombre ??
      `Espacio Optativo (Semestre ${pa.numero_semestre})`
    );
  }

  private toMateriaReferencia(pa: PlanAsignatura): MateriaReferencia {
    return {
      plan_asignatura_id: pa.id,
      asignatura_id: pa.asignatura_id,
      codigo: pa.asignatura?.codigo ?? null,
      nombre: this.obtenerNombreMateria(pa),
    };
  }
}
