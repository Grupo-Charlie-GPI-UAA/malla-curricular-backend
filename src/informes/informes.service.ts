import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { RoleName } from '../auth/constants/roles.constant';
import { Carrera } from '../carreras/entities/carrera.entity';
import { Facultad } from '../facultades/entities/facultad.entity';
import {
  EstadoHistorial,
  HistorialAcademico,
} from '../historial-academico/entities/historial-academico.entity';
import { MallaDinamicaService } from '../malla-dinamica/malla-dinamica.service';
import {
  PlanAsignatura,
  TipoPlanAsignatura,
} from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import {
  calcularMetricasEstudiantes,
  crearMetricasVacias,
} from '../planes-estudio/estadisticas-estudiantes.service';
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import {
  EstudianteSelectorItem,
  InformeAvanceEstudianteResponse,
  InformeMallaResponse,
  MateriaAvanceEstudiante,
  MateriaInformeMalla,
  ResumenOfertaFacultad,
  ResumenOfertaResponse,
  SemestreAvanceEstudiante,
  SemestreInformeMalla,
} from './interfaces/informes.interface';

function dividirNombreCompleto(nombreCompleto: string): {
  nombre: string;
  apellido: string;
} {
  const partes = nombreCompleto.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) {
    return { nombre: '', apellido: '' };
  }
  if (partes.length === 1) {
    return { nombre: partes[0], apellido: '' };
  }
  const corte = Math.ceil(partes.length / 2);
  return {
    nombre: partes.slice(0, corte).join(' '),
    apellido: partes.slice(corte).join(' '),
  };
}

@Injectable()
export class InformesService {
  constructor(
    private readonly mallaDinamicaService: MallaDinamicaService,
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
    @InjectRepository(Correlativa)
    private readonly correlativaRepository: Repository<Correlativa>,
    @InjectRepository(HistorialAcademico)
    private readonly historialRepository: Repository<HistorialAcademico>,
    @InjectRepository(Usuario)
    private readonly usuarioRepository: Repository<Usuario>,
  ) {}

  async getEstudiantes(actor?: Usuario): Promise<EstudianteSelectorItem[]> {
    if (
      this.mallaDinamicaService.isEstudiante(actor) ||
      this.mallaDinamicaService.isDocente(actor)
    ) {
      throw new ForbiddenException(
        'No tiene permisos para listar el directorio de estudiantes',
      );
    }

    const estudiantes = await this.usuarioRepository.find({
      where: {
        activo: true,
        rol: { nombre: RoleName.ESTUDIANTE },
      },
      relations: {
        rol: true,
        plan_estudio: { carrera: { facultad: true } },
      },
      order: { nombre_completo: 'ASC', id: 'ASC' },
    });

    return estudiantes.map((u) => {
      const { nombre, apellido } = dividirNombreCompleto(u.nombre_completo);
      const plan = u.plan_estudio;

      return {
        id: u.id,
        nombre,
        apellido,
        nombre_completo: u.nombre_completo,
        ci: u.ci,
        email: u.email,
        plan_estudio_id: u.plan_estudio_id ?? null,
        plan_estudio: plan
          ? {
              id: plan.id,
              nombre_plan: plan.nombre_plan,
              codigo_resolucion: plan.codigo_resolucion,
              anio_vigencia: plan.anio_vigencia,
              vigente: plan.vigente,
              carrera: plan.carrera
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
                : null,
            }
          : null,
      };
    });
  }

  async getInformeMalla(planEstudioId: number): Promise<InformeMallaResponse> {
    const estructura =
      await this.mallaDinamicaService.cargarEstructuraPlan(planEstudioId);

    const asignaturaIds = estructura.planAsignaturas
      .map((pa) => pa.asignatura_id)
      .filter((id): id is number => id !== null);

    const historialRelevante =
      asignaturaIds.length > 0
        ? await this.historialRepository.find({
            where: {
              estado: In([
                EstadoHistorial.EN_CURSO,
                EstadoHistorial.APROBADO,
                EstadoHistorial.CONVALIDADO,
              ]),
              asignatura_id: In(asignaturaIds),
            },
            loadEagerRelations: false,
          })
        : [];

    const cursandoPorAsignatura = new Map<number, Set<number>>();
    const aprobadosPorAsignatura = new Map<number, Set<number>>();
    const cursandoEnPlan = new Set<number>();
    const aprobadosEnPlan = new Set<number>();

    for (const registro of historialRelevante) {
      if (
        registro.plan_estudio_id !== null &&
        registro.plan_estudio_id !== undefined &&
        registro.plan_estudio_id !== planEstudioId
      ) {
        continue;
      }

      if (registro.estado === EstadoHistorial.EN_CURSO) {
        cursandoEnPlan.add(registro.usuario_id);
        const set =
          cursandoPorAsignatura.get(registro.asignatura_id) ??
          new Set<number>();
        set.add(registro.usuario_id);
        cursandoPorAsignatura.set(registro.asignatura_id, set);
      } else if (
        registro.estado === EstadoHistorial.APROBADO ||
        registro.estado === EstadoHistorial.CONVALIDADO
      ) {
        aprobadosEnPlan.add(registro.usuario_id);
        const set =
          aprobadosPorAsignatura.get(registro.asignatura_id) ??
          new Set<number>();
        set.add(registro.usuario_id);
        aprobadosPorAsignatura.set(registro.asignatura_id, set);
      }
    }

    const semestresMap = new Map<number, MateriaInformeMalla[]>();
    let materiasObligatorias = 0;
    let materiasOptativas = 0;
    let creditosSumadosMaterias = 0;

    for (const pa of estructura.planAsignaturas) {
      const creditos = pa.asignatura?.creditos ?? 0;
      creditosSumadosMaterias += creditos;

      if (pa.tipo === TipoPlanAsignatura.OPTATIVA) {
        materiasOptativas++;
      } else {
        materiasObligatorias++;
      }

      const materia: MateriaInformeMalla = {
        plan_asignatura_id: pa.id,
        asignatura_id: pa.asignatura_id,
        codigo: pa.asignatura?.codigo ?? null,
        nombre:
          pa.asignatura?.nombre ??
          `Espacio Optativo (Semestre ${pa.numero_semestre})`,
        tipo: pa.tipo,
        orden: pa.orden,
        creditos,
        horas_teoricas: pa.asignatura?.horas_teoricas ?? 0,
        horas_practicas: pa.asignatura?.horas_practicas ?? 0,
        correlativas: estructura.correlativasPorPa.get(pa.id) ?? [],
        creditos_minimos: estructura.creditosMinimosPorPa.get(pa.id) ?? null,
        alumnos_cursando:
          pa.asignatura_id !== null
            ? (cursandoPorAsignatura.get(pa.asignatura_id)?.size ?? 0)
            : 0,
        alumnos_aprobados:
          pa.asignatura_id !== null
            ? (aprobadosPorAsignatura.get(pa.asignatura_id)?.size ?? 0)
            : 0,
      };

      const lista = semestresMap.get(pa.numero_semestre) ?? [];
      lista.push(materia);
      semestresMap.set(pa.numero_semestre, lista);
    }

    const semestres: SemestreInformeMalla[] = [...semestresMap.entries()]
      .sort(([semA], [semB]) => semA - semB)
      .map(([numero_semestre, materias]) => ({
        numero_semestre,
        total_materias: materias.length,
        creditos_semestre: materias.reduce((acc, m) => acc + m.creditos, 0),
        materias,
      }));

    const facultad = estructura.carreraResumen?.facultad ?? null;
    const carrera = estructura.carreraResumen
      ? {
          id: estructura.carreraResumen.id,
          codigo: estructura.carreraResumen.codigo,
          nombre: estructura.carreraResumen.nombre,
          titulo_otorgado: estructura.carreraResumen.titulo_otorgado,
          duracion_semestres: estructura.carreraResumen.duracion_semestres,
        }
      : null;

    return {
      generado_en: new Date().toISOString(),
      facultad,
      carrera,
      plan: estructura.planResumen,
      totales: {
        total_semestres: semestres.length,
        total_materias: estructura.planAsignaturas.length,
        materias_obligatorias: materiasObligatorias,
        materias_optativas: materiasOptativas,
        creditos_plan: estructura.creditosTotales,
        creditos_sumados_materias: creditosSumadosMaterias,
        total_correlativas: estructura.correlativasCount,
        materias_con_requisito_creditos: estructura.requisitosCreditosCount,
        alumnos_cursando: cursandoEnPlan.size,
        alumnos_aprobados: aprobadosEnPlan.size,
      },
      semestres,
    };
  }

  async getAvanceEstudiante(
    planEstudioId: number,
    usuarioId?: number,
    actor?: Usuario,
  ): Promise<InformeAvanceEstudianteResponse> {
    if (this.mallaDinamicaService.isDocente(actor)) {
      throw new ForbiddenException(
        'El rol DOCENTE no tiene permisos para consultar el avance académico de estudiantes',
      );
    }

    const esEstudiante = this.mallaDinamicaService.isEstudiante(actor);
    const effectiveUsuarioId = esEstudiante ? actor!.id : usuarioId;

    if (effectiveUsuarioId === undefined) {
      throw new BadRequestException(
        'El parámetro usuarioId es obligatorio para consultar el avance de un estudiante',
      );
    }

    const estudiante = await this.usuarioRepository.findOne({
      where: { id: effectiveUsuarioId },
      relations: { rol: true },
    });

    if (!estudiante) {
      throw new NotFoundException(
        `Usuario con id ${effectiveUsuarioId} no encontrado`,
      );
    }

    const malla = await this.mallaDinamicaService.getMallaPlan(
      planEstudioId,
      effectiveUsuarioId,
      actor,
    );

    const historialEstudiante = await this.historialRepository.find({
      where: { usuario_id: effectiveUsuarioId },
      order: { periodo: 'ASC', id: 'ASC' },
    });

    const asignaturasDelPlan = new Set<number>(
      malla.materias
        .map((m) => m.asignatura_id)
        .filter((id): id is number => id !== null),
    );

    const notasDelPlan = historialEstudiante
      .filter(
        (h) =>
          asignaturasDelPlan.has(h.asignatura_id) &&
          h.nota !== null &&
          h.nota !== undefined &&
          !Number.isNaN(Number(h.nota)),
      )
      .map((h) => Number(h.nota));

    const promedioGeneral =
      notasDelPlan.length > 0
        ? Number(
            (
              notasDelPlan.reduce((sum, nota) => sum + nota, 0) /
              notasDelPlan.length
            ).toFixed(2),
          )
        : null;

    let aprobadas = 0;
    let convalidadas = 0;
    let enCurso = 0;
    let reprobadas = 0;
    let habilitadas = 0;
    let bloqueadas = 0;

    const semestresMap = new Map<number, MateriaAvanceEstudiante[]>();

    for (const m of malla.materias) {
      if (m.estado === 'APROBADO') {
        aprobadas++;
      } else if (m.estado === 'CONVALIDADO') {
        aprobadas++;
        convalidadas++;
      } else if (m.estado === 'EN_CURSO') {
        enCurso++;
      } else if (m.estado === 'HABILITADA') {
        habilitadas++;
      } else if (m.estado === 'BLOQUEADA') {
        bloqueadas++;
      }

      if (m.ultimo_estado_historial === EstadoHistorial.REPROBADO) {
        reprobadas++;
      }

      const item: MateriaAvanceEstudiante = {
        plan_asignatura_id: m.plan_asignatura_id,
        asignatura_id: m.asignatura_id,
        codigo: m.codigo,
        nombre: m.nombre,
        tipo: m.tipo,
        orden: m.orden,
        creditos: m.creditos,
        estado: m.estado,
        ultimo_estado_historial: m.ultimo_estado_historial,
        nota: m.nota,
        periodo: m.periodo,
        correlativas_requeridas: m.correlativas_requeridas,
        creditos_minimos: m.creditos_minimos,
        motivos_bloqueo: m.motivos_bloqueo,
      };

      const lista = semestresMap.get(m.numero_semestre) ?? [];
      lista.push(item);
      semestresMap.set(m.numero_semestre, lista);
    }

    const semestres: SemestreAvanceEstudiante[] = [...semestresMap.entries()]
      .sort(([semA], [semB]) => semA - semB)
      .map(([numero_semestre, materias]) => ({
        numero_semestre,
        total_materias: materias.length,
        aprobadas: materias.filter(
          (m) => m.estado === 'APROBADO' || m.estado === 'CONVALIDADO',
        ).length,
        en_curso: materias.filter((m) => m.estado === 'EN_CURSO').length,
        reprobadas: materias.filter(
          (m) => m.ultimo_estado_historial === EstadoHistorial.REPROBADO,
        ).length,
        habilitadas: materias.filter((m) => m.estado === 'HABILITADA').length,
        bloqueadas: materias.filter((m) => m.estado === 'BLOQUEADA').length,
        creditos_semestre: materias.reduce((acc, m) => acc + m.creditos, 0),
        creditos_aprobados_semestre: materias
          .filter(
            (m) => m.estado === 'APROBADO' || m.estado === 'CONVALIDADO',
          )
          .reduce((acc, m) => acc + m.creditos, 0),
        materias,
      }));

    return {
      generado_en: new Date().toISOString(),
      estudiante: {
        id: estudiante.id,
        nombre_completo: estudiante.nombre_completo,
        ci: estudiante.ci,
        email: estudiante.email,
        rol:
          typeof estudiante.rol === 'string'
            ? estudiante.rol
            : (estudiante.rol?.nombre ?? null),
        plan_estudio_id: estudiante.plan_estudio_id ?? null,
      },
      plan: malla.plan,
      carrera: malla.carrera,
      resumen_kpi: {
        total_materias: malla.materias.length,
        aprobadas,
        convalidadas,
        en_curso: enCurso,
        reprobadas,
        habilitadas,
        bloqueadas,
        creditos_acumulados: malla.creditos_aprobados,
        creditos_totales: malla.creditos_totales,
        porcentaje_avance: malla.porcentaje_avance,
        promedio_general: promedioGeneral,
      },
      semestres,
    };
  }

  async getResumenOferta(): Promise<ResumenOfertaResponse> {
    const [
      facultades,
      carreras,
      planes,
      planAsignaturas,
      correlativas,
      totalAsignaturasCatalogo,
      estudiantes,
      historial,
    ] = await Promise.all([
      this.facultadRepository.find({ order: { nombre: 'ASC', id: 'ASC' } }),
      this.carreraRepository.find({ loadEagerRelations: false }),
      this.planEstudioRepository.find({ loadEagerRelations: false }),
      this.planAsignaturaRepository.find({
        relations: { asignatura: true },
        loadEagerRelations: false,
      }),
      this.correlativaRepository.find({ loadEagerRelations: false }),
      this.asignaturaRepository.count(),
      this.usuarioRepository.find({
        where: { rol: { nombre: RoleName.ESTUDIANTE } },
        relations: { rol: true },
        loadEagerRelations: false,
      }),
      this.historialRepository.find({ loadEagerRelations: false }),
    ]);

    const metricasEstudiantes = calcularMetricasEstudiantes({
      planes,
      carreras,
      planAsignaturas,
      estudiantes,
      historial,
    });

    const carreraToFacultad = new Map<number, number>();
    for (const carrera of carreras) {
      carreraToFacultad.set(carrera.id, carrera.facultad_id);
    }

    const planToFacultad = new Map<number, number>();
    for (const plan of planes) {
      const facultadId = carreraToFacultad.get(plan.carrera_id);
      if (facultadId !== undefined) {
        planToFacultad.set(plan.id, facultadId);
      }
    }

    const paToFacultad = new Map<number, number>();
    const asignaturasPorFacultad = new Map<number, Set<number>>();
    const espaciosPorFacultad = new Map<number, number>();
    const asignaturasEnPlanesGlobal = new Set<number>();

    for (const pa of planAsignaturas) {
      if (pa.asignatura_id !== null) {
        asignaturasEnPlanesGlobal.add(pa.asignatura_id);
      }
      const facultadId = planToFacultad.get(pa.plan_estudio_id);
      if (facultadId === undefined) {
        continue;
      }

      paToFacultad.set(pa.id, facultadId);
      espaciosPorFacultad.set(
        facultadId,
        (espaciosPorFacultad.get(facultadId) ?? 0) + 1,
      );

      if (pa.asignatura_id !== null) {
        const set = asignaturasPorFacultad.get(facultadId) ?? new Set<number>();
        set.add(pa.asignatura_id);
        asignaturasPorFacultad.set(facultadId, set);
      }
    }

    const correlativasPorFacultad = new Map<number, number>();
    for (const corr of correlativas) {
      const facultadId = paToFacultad.get(corr.plan_asignatura_id);
      if (facultadId !== undefined) {
        correlativasPorFacultad.set(
          facultadId,
          (correlativasPorFacultad.get(facultadId) ?? 0) + 1,
        );
      }
    }

    const porFacultad: ResumenOfertaFacultad[] = facultades.map((facultad) => {
      const carrerasFac = carreras.filter((c) => c.facultad_id === facultad.id);
      const carreraIdsFac = new Set(carrerasFac.map((c) => c.id));
      const planesFac = planes.filter((p) => carreraIdsFac.has(p.carrera_id));
      const metricasFac =
        metricasEstudiantes.porFacultad.get(facultad.id) ??
        crearMetricasVacias();

      return {
        facultad_id: facultad.id,
        codigo: facultad.codigo,
        nombre: facultad.nombre,
        activa: facultad.activo,
        total_carreras: carrerasFac.length,
        carreras_activas: carrerasFac.filter((c) => c.activo).length,
        total_planes: planesFac.length,
        planes_vigentes: planesFac.filter((p) => p.vigente).length,
        total_asignaturas: asignaturasPorFacultad.get(facultad.id)?.size ?? 0,
        total_espacios_malla: espaciosPorFacultad.get(facultad.id) ?? 0,
        total_correlativas: correlativasPorFacultad.get(facultad.id) ?? 0,
        ...metricasFac,
      };
    });

    return {
      generado_en: new Date().toISOString(),
      totales_generales: {
        total_facultades: facultades.length,
        total_carreras: carreras.length,
        carreras_activas: carreras.filter((c) => c.activo).length,
        total_planes: planes.length,
        planes_vigentes: planes.filter((p) => p.vigente).length,
        total_asignaturas_catalogo: totalAsignaturasCatalogo,
        total_asignaturas_en_planes: asignaturasEnPlanesGlobal.size,
        total_correlativas: correlativas.length,
        ...metricasEstudiantes.global,
      },
      por_facultad: porFacultad,
    };
  }
}
