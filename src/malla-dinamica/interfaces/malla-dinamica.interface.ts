import { EstadoHistorial } from '../../historial-academico/entities/historial-academico.entity';
import { TipoPlanAsignatura } from '../../plan-asignaturas/entities/plan-asignatura.entity';

export type EstadoMalla =
  | 'APROBADO'
  | 'CONVALIDADO'
  | 'EN_CURSO'
  | 'REPROBADO'
  | 'HABILITADA'
  | 'BLOQUEADA';

export type EstadoSimulacion = 'APROBADO_SIMULADO' | 'HABILITADA' | 'BLOQUEADA';

export interface MateriaReferencia {
  plan_asignatura_id: number;
  asignatura_id: number | null;
  codigo: string | null;
  nombre: string;
}

export interface PlanResumen {
  id: number;
  codigo_resolucion: string;
  anio_vigencia: number;
  nombre_plan: string;
  total_creditos: number;
  vigente: boolean;
}

export interface CarreraResumen {
  id: number;
  codigo: string;
  nombre: string;
  titulo_otorgado: string;
  duracion_semestres: number;
  facultad: {
    id: number;
    codigo: string;
    nombre: string;
  } | null;
}

export interface MateriaMallaDinamica {
  plan_asignatura_id: number;
  asignatura_id: number | null;
  codigo: string | null;
  nombre: string;
  numero_semestre: number;
  tipo: TipoPlanAsignatura;
  creditos: number;
  orden: number;
  correlativas_requeridas: MateriaReferencia[];
  desbloquea: MateriaReferencia[];
  creditos_minimos: number | null;
  estado: EstadoMalla;
  ultimo_estado_historial: EstadoHistorial | null;
  nota: number | null;
  periodo: string | null;
  motivos_bloqueo: string[];
}

export interface MallaDinamicaResponse {
  plan: PlanResumen;
  carrera: CarreraResumen | null;
  usuario_id: number | null;
  creditos_totales: number;
  creditos_aprobados: number;
  porcentaje_avance: number;
  materias: MateriaMallaDinamica[];
}

export interface MateriaSimulada {
  plan_asignatura_id: number;
  asignatura_id: number | null;
  codigo: string | null;
  nombre: string;
  numero_semestre: number;
  tipo: TipoPlanAsignatura;
  creditos: number;
  orden: number;
  correlativas_requeridas: MateriaReferencia[];
  desbloquea: MateriaReferencia[];
  creditos_minimos: number | null;
  estado: EstadoSimulacion;
  motivos_bloqueo: string[];
}

export interface SimulacionMallaResponse {
  plan: PlanResumen;
  carrera: CarreraResumen | null;
  creditos_totales: number;
  creditos_aprobados_simulados: number;
  porcentaje_avance: number;
  resumen: {
    aprobadas_simuladas: number;
    habilitadas: number;
    bloqueadas: number;
    total_materias: number;
  };
  materias: MateriaSimulada[];
}
