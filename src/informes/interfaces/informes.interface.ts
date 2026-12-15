import { EstadoHistorial } from '../../historial-academico/entities/historial-academico.entity';
import {
  CarreraResumen,
  EstadoMalla,
  MateriaReferencia,
  PlanResumen,
} from '../../malla-dinamica/interfaces/malla-dinamica.interface';
import { TipoPlanAsignatura } from '../../plan-asignaturas/entities/plan-asignatura.entity';

export interface MateriaInformeMalla {
  plan_asignatura_id: number;
  asignatura_id: number | null;
  codigo: string | null;
  nombre: string;
  tipo: TipoPlanAsignatura;
  orden: number;
  creditos: number;
  horas_teoricas: number;
  horas_practicas: number;
  correlativas: MateriaReferencia[];
  creditos_minimos: number | null;
  alumnos_cursando: number;
  alumnos_aprobados: number;
}

export interface SemestreInformeMalla {
  numero_semestre: number;
  total_materias: number;
  creditos_semestre: number;
  materias: MateriaInformeMalla[];
}

export interface InformeMallaResponse {
  generado_en: string;
  facultad: {
    id: number;
    codigo: string;
    nombre: string;
  } | null;
  carrera: Omit<CarreraResumen, 'facultad'> | null;
  plan: PlanResumen;
  totales: {
    total_semestres: number;
    total_materias: number;
    materias_obligatorias: number;
    materias_optativas: number;
    creditos_plan: number;
    creditos_sumados_materias: number;
    total_correlativas: number;
    materias_con_requisito_creditos: number;
    alumnos_cursando: number;
    alumnos_aprobados: number;
  };
  semestres: SemestreInformeMalla[];
}

export interface MateriaAvanceEstudiante {
  plan_asignatura_id: number;
  asignatura_id: number | null;
  codigo: string | null;
  nombre: string;
  tipo: TipoPlanAsignatura;
  orden: number;
  creditos: number;
  estado: EstadoMalla;
  ultimo_estado_historial: EstadoHistorial | null;
  nota: number | null;
  periodo: string | null;
  correlativas_requeridas: MateriaReferencia[];
  creditos_minimos: number | null;
  motivos_bloqueo: string[];
}

export interface SemestreAvanceEstudiante {
  numero_semestre: number;
  total_materias: number;
  aprobadas: number;
  en_curso: number;
  reprobadas: number;
  habilitadas: number;
  bloqueadas: number;
  creditos_semestre: number;
  creditos_aprobados_semestre: number;
  materias: MateriaAvanceEstudiante[];
}

export interface InformeAvanceEstudianteResponse {
  generado_en: string;
  estudiante: {
    id: number;
    nombre_completo: string;
    ci: string;
    email: string;
    rol: string | null;
    plan_estudio_id: number | null;
  };
  plan: PlanResumen;
  carrera: CarreraResumen | null;
  resumen_kpi: {
    total_materias: number;
    aprobadas: number;
    convalidadas: number;
    en_curso: number;
    reprobadas: number;
    habilitadas: number;
    bloqueadas: number;
    creditos_acumulados: number;
    creditos_totales: number;
    porcentaje_avance: number;
    promedio_general: number | null;
  };
  semestres: SemestreAvanceEstudiante[];
}

export interface ResumenOfertaFacultad {
  facultad_id: number;
  codigo: string;
  nombre: string;
  activa: boolean;
  total_carreras: number;
  carreras_activas: number;
  total_planes: number;
  planes_vigentes: number;
  total_asignaturas: number;
  total_espacios_malla: number;
  total_correlativas: number;
  inscriptos: number;
  cursando: number;
  finalizados: number;
  inactivos: number;
  alumnos_cursando: number;
}

export interface ResumenOfertaResponse {
  generado_en: string;
  totales_generales: {
    total_facultades: number;
    total_carreras: number;
    carreras_activas: number;
    total_planes: number;
    planes_vigentes: number;
    total_asignaturas_catalogo: number;
    total_asignaturas_en_planes: number;
    total_correlativas: number;
    inscriptos: number;
    cursando: number;
    finalizados: number;
    inactivos: number;
    alumnos_cursando: number;
  };
  por_facultad: ResumenOfertaFacultad[];
}

export interface EstudianteSelectorItem {
  id: number;
  nombre: string;
  apellido: string;
  nombre_completo: string;
  ci: string;
  email: string;
  plan_estudio_id: number | null;
  plan_estudio: {
    id: number;
    nombre_plan: string;
    codigo_resolucion: string;
    anio_vigencia: number;
    vigente: boolean;
    carrera: CarreraResumen | null;
  } | null;
}
