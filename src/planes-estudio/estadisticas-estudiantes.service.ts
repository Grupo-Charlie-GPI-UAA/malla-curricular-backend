import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RoleName } from '../auth/constants/roles.constant';
import { Carrera } from '../carreras/entities/carrera.entity';
import {
  EstadoHistorial,
  HistorialAcademico,
} from '../historial-academico/entities/historial-academico.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { PlanEstudio } from './entities/plan-estudio.entity';

export interface MetricasEstudiantes {
  inscriptos: number;
  cursando: number;
  finalizados: number;
  inactivos: number;
  alumnos_cursando: number;
}

export interface ResumenMetricasEstudiantes {
  porPlan: Map<number, MetricasEstudiantes>;
  porCarrera: Map<number, MetricasEstudiantes>;
  porFacultad: Map<number, MetricasEstudiantes>;
  global: MetricasEstudiantes;
}

export interface DatosMetricasEstudiantes {
  planes: Pick<PlanEstudio, 'id' | 'carrera_id' | 'total_creditos'>[];
  carreras: Pick<Carrera, 'id' | 'facultad_id'>[];
  planAsignaturas: Array<{
    plan_estudio_id: number;
    asignatura_id: number | null;
    asignatura?: { creditos?: number | null } | null;
  }>;
  estudiantes: Array<{
    id: number;
    activo: boolean;
    plan_estudio_id: number | null;
    rol?: { nombre?: string } | string | null;
  }>;
  historial: Array<{
    usuario_id: number;
    asignatura_id: number;
    plan_estudio_id: number | null;
    estado: EstadoHistorial;
  }>;
}

type EstadoEstudianteClasificacion = 'FINALIZADO' | 'CURSANDO' | 'INACTIVO';

export function crearMetricasVacias(): MetricasEstudiantes {
  return {
    inscriptos: 0,
    cursando: 0,
    finalizados: 0,
    inactivos: 0,
    alumnos_cursando: 0,
  };
}

function esRolEstudiante(
  rol?: { nombre?: string } | string | null,
): boolean {
  const nombre = typeof rol === 'string' ? rol : rol?.nombre;
  return nombre?.trim().toUpperCase() === String(RoleName.ESTUDIANTE);
}

function combinarEstado(
  actual: EstadoEstudianteClasificacion | undefined,
  nuevo: EstadoEstudianteClasificacion,
): EstadoEstudianteClasificacion {
  if (actual === 'FINALIZADO' || nuevo === 'FINALIZADO') {
    return 'FINALIZADO';
  }
  if (actual === 'CURSANDO' || nuevo === 'CURSANDO') {
    return 'CURSANDO';
  }
  return 'INACTIVO';
}

function contarEstados(
  estadosPorEstudiante: Map<number, EstadoEstudianteClasificacion>,
): MetricasEstudiantes {
  let cursando = 0;
  let finalizados = 0;
  let inactivos = 0;

  for (const estado of estadosPorEstudiante.values()) {
    if (estado === 'FINALIZADO') {
      finalizados++;
    } else if (estado === 'CURSANDO') {
      cursando++;
    } else {
      inactivos++;
    }
  }

  return {
    inscriptos: cursando + finalizados + inactivos,
    cursando,
    finalizados,
    inactivos,
    alumnos_cursando: cursando,
  };
}

/**
 * Calcula las métricas de estudiantes (`inscriptos`, `cursando`, `finalizados`,
 * `inactivos`, más `alumnos_cursando: cursando`) por plan, por carrera, por
 * facultad y a nivel global, garantizando siempre
 * `inscriptos === cursando + finalizados + inactivos`.
 */
export function calcularMetricasEstudiantes(
  datos: DatosMetricasEstudiantes,
): ResumenMetricasEstudiantes {
  const estudiantesMap = new Map<
    number,
    { id: number; activo: boolean; plan_estudio_id: number | null }
  >();
  for (const u of datos.estudiantes) {
    if (u.rol !== undefined && u.rol !== null && !esRolEstudiante(u.rol)) {
      continue;
    }
    estudiantesMap.set(u.id, {
      id: u.id,
      activo: Boolean(u.activo),
      plan_estudio_id: u.plan_estudio_id ?? null,
    });
  }

  const planById = new Map<
    number,
    Pick<PlanEstudio, 'id' | 'carrera_id' | 'total_creditos'>
  >();
  for (const plan of datos.planes) {
    planById.set(plan.id, plan);
  }

  const carreraToFacultad = new Map<number, number>();
  for (const carrera of datos.carreras) {
    carreraToFacultad.set(carrera.id, carrera.facultad_id);
  }

  // Por plan: mapa asignatura_id -> créditos
  const creditosAsigPorPlan = new Map<number, Map<number, number>>();
  // Índice inverso: asignatura_id -> planes que la contienen
  const planesPorAsignatura = new Map<number, Set<number>>();

  for (const pa of datos.planAsignaturas) {
    if (pa.asignatura_id === null) {
      continue;
    }
    const creditos = Number(pa.asignatura?.creditos) || 0;
    const mapaPlan =
      creditosAsigPorPlan.get(pa.plan_estudio_id) ?? new Map<number, number>();
    if (!mapaPlan.has(pa.asignatura_id)) {
      mapaPlan.set(pa.asignatura_id, creditos);
    }
    creditosAsigPorPlan.set(pa.plan_estudio_id, mapaPlan);

    const setPlanes =
      planesPorAsignatura.get(pa.asignatura_id) ?? new Set<number>();
    setPlanes.add(pa.plan_estudio_id);
    planesPorAsignatura.set(pa.asignatura_id, setPlanes);
  }

  // Universo de estudiantes por plan: planId -> Set<usuarioId>
  const universoPorPlan = new Map<number, Set<number>>();
  // Asignaturas aprobadas/convalidadas por plan y estudiante: planId -> usuarioId -> Set<asignaturaId>
  const aprobadasPorPlanYEstudiante = new Map<
    number,
    Map<number, Set<number>>
  >();

  const registrarEnPlan = (planId: number, usuarioId: number) => {
    if (!planById.has(planId)) {
      return;
    }
    const set = universoPorPlan.get(planId) ?? new Set<number>();
    set.add(usuarioId);
    universoPorPlan.set(planId, set);
  };

  const registrarAprobada = (
    planId: number,
    usuarioId: number,
    asignaturaId: number,
  ) => {
    if (!planById.has(planId)) {
      return;
    }
    const porUsuario =
      aprobadasPorPlanYEstudiante.get(planId) ?? new Map<number, Set<number>>();
    const setAsigs = porUsuario.get(usuarioId) ?? new Set<number>();
    setAsigs.add(asignaturaId);
    porUsuario.set(usuarioId, setAsigs);
    aprobadasPorPlanYEstudiante.set(planId, porUsuario);
  };

  // 1) Estudiantes con usuario.plan_estudio_id = plan.id
  for (const est of estudiantesMap.values()) {
    if (est.plan_estudio_id !== null) {
      registrarEnPlan(est.plan_estudio_id, est.id);
    }
  }

  // 2) Estudiantes con registros en historial_academico vinculados a un plan_asignatura de ese plan
  for (const h of datos.historial) {
    if (!estudiantesMap.has(h.usuario_id)) {
      continue;
    }

    const esAprobada =
      h.estado === EstadoHistorial.APROBADO ||
      h.estado === EstadoHistorial.CONVALIDADO;

    if (h.plan_estudio_id !== null && h.plan_estudio_id !== undefined) {
      const mapaPlan = creditosAsigPorPlan.get(h.plan_estudio_id);
      if (mapaPlan && mapaPlan.has(h.asignatura_id)) {
        registrarEnPlan(h.plan_estudio_id, h.usuario_id);
        if (esAprobada) {
          registrarAprobada(h.plan_estudio_id, h.usuario_id, h.asignatura_id);
        }
      }
    } else {
      const planesConAsig = planesPorAsignatura.get(h.asignatura_id);
      if (planesConAsig) {
        for (const planId of planesConAsig) {
          registrarEnPlan(planId, h.usuario_id);
          if (esAprobada) {
            registrarAprobada(planId, h.usuario_id, h.asignatura_id);
          }
        }
      }
    }
  }

  const porPlan = new Map<number, MetricasEstudiantes>();
  const estadosPorCarrera = new Map<
    number,
    Map<number, EstadoEstudianteClasificacion>
  >();
  const estadosPorFacultad = new Map<
    number,
    Map<number, EstadoEstudianteClasificacion>
  >();
  const estadosGlobal = new Map<number, EstadoEstudianteClasificacion>();

  for (const plan of datos.planes) {
    const estudiantesDelPlan = universoPorPlan.get(plan.id) ?? new Set<number>();
    const mapaCreditos = creditosAsigPorPlan.get(plan.id);
    const aprobadasDelPlan = aprobadasPorPlanYEstudiante.get(plan.id);
    const estadosPlan = new Map<number, EstadoEstudianteClasificacion>();

    const facultadId = carreraToFacultad.get(plan.carrera_id);

    for (const usuarioId of estudiantesDelPlan) {
      const estudiante = estudiantesMap.get(usuarioId);
      if (!estudiante) {
        continue;
      }

      const asigsAprobadas = aprobadasDelPlan?.get(usuarioId);
      let creditosAprobados = 0;
      if (asigsAprobadas && mapaCreditos) {
        for (const asigId of asigsAprobadas) {
          creditosAprobados += mapaCreditos.get(asigId) ?? 0;
        }
      }

      let estado: EstadoEstudianteClasificacion;
      if (plan.total_creditos > 0 && creditosAprobados >= plan.total_creditos) {
        estado = 'FINALIZADO';
      } else if (estudiante.activo) {
        estado = 'CURSANDO';
      } else {
        estado = 'INACTIVO';
      }

      estadosPlan.set(usuarioId, estado);

      // Agregación por carrera (estudiantes únicos)
      const mapCarrera =
        estadosPorCarrera.get(plan.carrera_id) ??
        new Map<number, EstadoEstudianteClasificacion>();
      mapCarrera.set(
        usuarioId,
        combinarEstado(mapCarrera.get(usuarioId), estado),
      );
      estadosPorCarrera.set(plan.carrera_id, mapCarrera);

      // Agregación por facultad (estudiantes únicos)
      if (facultadId !== undefined) {
        const mapFac =
          estadosPorFacultad.get(facultadId) ??
          new Map<number, EstadoEstudianteClasificacion>();
        mapFac.set(usuarioId, combinarEstado(mapFac.get(usuarioId), estado));
        estadosPorFacultad.set(facultadId, mapFac);
      }

      // Agregación global (estudiantes únicos)
      estadosGlobal.set(
        usuarioId,
        combinarEstado(estadosGlobal.get(usuarioId), estado),
      );
    }

    porPlan.set(plan.id, contarEstados(estadosPlan));
  }

  const porCarrera = new Map<number, MetricasEstudiantes>();
  for (const carrera of datos.carreras) {
    const mapa = estadosPorCarrera.get(carrera.id);
    porCarrera.set(
      carrera.id,
      mapa ? contarEstados(mapa) : crearMetricasVacias(),
    );
  }

  const porFacultad = new Map<number, MetricasEstudiantes>();
  for (const [facultadId, mapa] of estadosPorFacultad.entries()) {
    porFacultad.set(facultadId, contarEstados(mapa));
  }

  return {
    porPlan,
    porCarrera,
    porFacultad,
    global: contarEstados(estadosGlobal),
  };
}

@Injectable()
export class EstadisticasEstudiantesService {
  constructor(
    @InjectRepository(PlanEstudio)
    private readonly planEstudioRepository: Repository<PlanEstudio>,
    @InjectRepository(Carrera)
    private readonly carreraRepository: Repository<Carrera>,
    @InjectRepository(PlanAsignatura)
    private readonly planAsignaturaRepository: Repository<PlanAsignatura>,
    @InjectRepository(HistorialAcademico)
    private readonly historialRepository: Repository<HistorialAcademico>,
    @InjectRepository(Usuario)
    private readonly usuarioRepository: Repository<Usuario>,
  ) {}

  async calcularResumen(): Promise<ResumenMetricasEstudiantes> {
    const [planes, carreras, planAsignaturas, estudiantes, historial] =
      await Promise.all([
        this.planEstudioRepository.find({ loadEagerRelations: false }),
        this.carreraRepository.find({ loadEagerRelations: false }),
        this.planAsignaturaRepository.find({
          relations: { asignatura: true },
          loadEagerRelations: false,
        }),
        this.usuarioRepository.find({
          where: { rol: { nombre: RoleName.ESTUDIANTE } },
          relations: { rol: true },
          loadEagerRelations: false,
        }),
        this.historialRepository.find({ loadEagerRelations: false }),
      ]);

    return calcularMetricasEstudiantes({
      planes,
      carreras,
      planAsignaturas,
      estudiantes,
      historial,
    });
  }
}
