import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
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
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import { RequisitoCreditos } from '../prerrequisitos/entities/requisito-creditos.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { InformesService } from './informes.service';

function makeActor(id: number, rolNombre: RoleName): Usuario {
  return {
    id,
    nombre_completo: `Usuario ${id}`,
    ci: `CI-${id}`,
    email: `user${id}@uaa.edu.py`,
    activo: true,
    rol: { id: 1, nombre: rolNombre },
  } as Usuario;
}

describe('InformesService', () => {
  let informesService: InformesService;
  let mallaService: MallaDinamicaService;

  let facultadRepo: jest.Mocked<Pick<Repository<Facultad>, 'find'>>;
  let carreraRepo: jest.Mocked<Pick<Repository<Carrera>, 'find'>>;
  let planRepo: jest.Mocked<Pick<Repository<PlanEstudio>, 'find' | 'findOne'>>;
  let asignaturaRepo: jest.Mocked<Pick<Repository<Asignatura>, 'count'>>;
  let planAsigRepo: jest.Mocked<Pick<Repository<PlanAsignatura>, 'find'>>;
  let corrRepo: jest.Mocked<Pick<Repository<Correlativa>, 'find'>>;
  let reqCredRepo: jest.Mocked<Pick<Repository<RequisitoCreditos>, 'find'>>;
  let historialRepo: jest.Mocked<Pick<Repository<HistorialAcademico>, 'find'>>;
  let usuarioRepo: jest.Mocked<
    Pick<Repository<Usuario>, 'findOne' | 'existsBy'>
  >;

  beforeEach(() => {
    const plan: PlanEstudio = {
      id: 1,
      codigo_resolucion: 'RES-2024-01',
      anio_vigencia: 2024,
      nombre_plan: 'Plan Sistemas 2024',
      total_creditos: 20,
      vigente: true,
      carrera_id: 10,
      carrera: {
        id: 10,
        codigo: 'INF',
        nombre: 'Ingeniería Informática',
        titulo_otorgado: 'Ingeniero Informático',
        duracion_semestres: 10,
        activo: true,
        facultad_id: 1,
        facultad: {
          id: 1,
          codigo: 'FACyT',
          nombre: 'Facultad de Ciencias y Tecnología',
          activo: true,
        },
      },
    } as PlanEstudio;

    const planAsignaturas: PlanAsignatura[] = [
      {
        id: 101,
        plan_estudio_id: 1,
        asignatura_id: 1,
        numero_semestre: 1,
        tipo: TipoPlanAsignatura.OBLIGATORIA,
        orden: 1,
        asignatura: {
          id: 1,
          codigo: 'MAT-101',
          nombre: 'Cálculo I',
          creditos: 5,
          horas_teoricas: 40,
          horas_practicas: 20,
        } as Asignatura,
      },
      {
        id: 102,
        plan_estudio_id: 1,
        asignatura_id: 2,
        numero_semestre: 1,
        tipo: TipoPlanAsignatura.OBLIGATORIA,
        orden: 2,
        asignatura: {
          id: 2,
          codigo: 'INF-101',
          nombre: 'Programación I',
          creditos: 5,
          horas_teoricas: 30,
          horas_practicas: 30,
        } as Asignatura,
      },
      {
        id: 103,
        plan_estudio_id: 1,
        asignatura_id: 3,
        numero_semestre: 2,
        tipo: TipoPlanAsignatura.OBLIGATORIA,
        orden: 1,
        asignatura: {
          id: 3,
          codigo: 'INF-201',
          nombre: 'Programación II',
          creditos: 5,
          horas_teoricas: 30,
          horas_practicas: 30,
        } as Asignatura,
      },
      {
        id: 104,
        plan_estudio_id: 1,
        asignatura_id: 4,
        numero_semestre: 2,
        tipo: TipoPlanAsignatura.OPTATIVA,
        orden: 2,
        asignatura: {
          id: 4,
          codigo: 'OPT-201',
          nombre: 'Taller Libre',
          creditos: 5,
          horas_teoricas: 20,
          horas_practicas: 20,
        } as Asignatura,
      },
    ] as PlanAsignatura[];

    const correlativas: Correlativa[] = [
      { id: 1, plan_asignatura_id: 103, requisito_plan_asignatura_id: 102 },
    ] as Correlativa[];

    const requisitosCreditos: RequisitoCreditos[] = [
      { id: 1, plan_asignatura_id: 104, creditos_minimos: 10 },
    ] as RequisitoCreditos[];

    facultadRepo = { find: jest.fn().mockResolvedValue([]) } as never;
    carreraRepo = { find: jest.fn().mockResolvedValue([]) } as never;
    planRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(plan),
    } as never;
    asignaturaRepo = { count: jest.fn().mockResolvedValue(0) } as never;
    planAsigRepo = {
      find: jest.fn().mockResolvedValue(planAsignaturas),
    } as never;
    corrRepo = { find: jest.fn().mockResolvedValue(correlativas) } as never;
    reqCredRepo = {
      find: jest.fn().mockResolvedValue(requisitosCreditos),
    } as never;
    historialRepo = { find: jest.fn().mockResolvedValue([]) } as never;
    usuarioRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(makeActor(15, RoleName.ESTUDIANTE)),
      existsBy: jest.fn().mockResolvedValue(true),
    } as never;

    mallaService = new MallaDinamicaService(
      planRepo as unknown as Repository<PlanEstudio>,
      planAsigRepo as unknown as Repository<PlanAsignatura>,
      corrRepo as unknown as Repository<Correlativa>,
      reqCredRepo as unknown as Repository<RequisitoCreditos>,
      historialRepo as unknown as Repository<HistorialAcademico>,
      usuarioRepo as unknown as Repository<Usuario>,
    );

    informesService = new InformesService(
      mallaService,
      facultadRepo as unknown as Repository<Facultad>,
      carreraRepo as unknown as Repository<Carrera>,
      planRepo as unknown as Repository<PlanEstudio>,
      asignaturaRepo as unknown as Repository<Asignatura>,
      planAsigRepo as unknown as Repository<PlanAsignatura>,
      corrRepo as unknown as Repository<Correlativa>,
      historialRepo as unknown as Repository<HistorialAcademico>,
      usuarioRepo as unknown as Repository<Usuario>,
    );
  });

  describe('getEstudiantes', () => {
    it('devuelve lista liviana de estudiantes activos con plan_estudio para roles autorizados', async () => {
      (usuarioRepo as unknown as { find: jest.Mock }).find.mockResolvedValueOnce(
        [
          {
            id: 15,
            nombre_completo: 'María Fernanda López',
            ci: '5123456',
            email: 'maria@uaa.edu.py',
            password_hash: 'SECRET_HASH',
            activo: true,
            plan_estudio_id: 1,
            plan_estudio: {
              id: 1,
              nombre_plan: 'Plan Sistemas 2024',
              codigo_resolucion: 'RES-2024-01',
              anio_vigencia: 2024,
              vigente: true,
              carrera: {
                id: 10,
                codigo: 'INF',
                nombre: 'Ingeniería Informática',
                titulo_otorgado: 'Ingeniero Informático',
                duracion_semestres: 10,
                facultad: {
                  id: 1,
                  codigo: 'FACyT',
                  nombre: 'Facultad de Ciencias y Tecnología',
                },
              },
            },
          },
        ],
      );

      const auditor = makeActor(50, 'AUDITOR' as RoleName);
      const lista = await informesService.getEstudiantes(auditor);

      expect(lista).toHaveLength(1);
      expect(lista[0]).toEqual({
        id: 15,
        nombre: 'María Fernanda',
        apellido: 'López',
        nombre_completo: 'María Fernanda López',
        ci: '5123456',
        email: 'maria@uaa.edu.py',
        plan_estudio_id: 1,
        plan_estudio: {
          id: 1,
          nombre_plan: 'Plan Sistemas 2024',
          codigo_resolucion: 'RES-2024-01',
          anio_vigencia: 2024,
          vigente: true,
          carrera: {
            id: 10,
            codigo: 'INF',
            nombre: 'Ingeniería Informática',
            titulo_otorgado: 'Ingeniero Informático',
            duracion_semestres: 10,
            facultad: {
              id: 1,
              codigo: 'FACyT',
              nombre: 'Facultad de Ciencias y Tecnología',
            },
          },
        },
      });
      expect((lista[0] as unknown as Record<string, unknown>).password_hash).toBeUndefined();
    });

    it('bloquea con ForbiddenException a ESTUDIANTE y DOCENTE', async () => {
      await expect(
        informesService.getEstudiantes(makeActor(15, RoleName.ESTUDIANTE)),
      ).rejects.toBeInstanceOf(ForbiddenException);

      await expect(
        informesService.getEstudiantes(makeActor(8, RoleName.DOCENTE)),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('getInformeMalla', () => {
    it('agrupa materias por semestre con créditos, correlativas, créditos mínimos, alumnos_cursando y alumnos_aprobados', async () => {
      historialRepo.find.mockResolvedValueOnce([
        {
          id: 1,
          usuario_id: 15,
          asignatura_id: 1,
          plan_estudio_id: 1,
          estado: EstadoHistorial.EN_CURSO,
        },
        {
          id: 2,
          usuario_id: 16,
          asignatura_id: 1,
          plan_estudio_id: 1,
          estado: EstadoHistorial.EN_CURSO,
        },
        {
          id: 3,
          usuario_id: 15,
          asignatura_id: 2,
          plan_estudio_id: 1,
          estado: EstadoHistorial.EN_CURSO,
        },
        {
          id: 4,
          usuario_id: 20,
          asignatura_id: 1,
          plan_estudio_id: 1,
          estado: EstadoHistorial.APROBADO,
        },
        {
          id: 5,
          usuario_id: 21,
          asignatura_id: 1,
          plan_estudio_id: 1,
          estado: EstadoHistorial.CONVALIDADO,
        },
      ] as HistorialAcademico[]);

      const informe = await informesService.getInformeMalla(1);

      expect(informe.facultad?.codigo).toBe('FACyT');
      expect(informe.carrera?.codigo).toBe('INF');
      expect(informe.plan.codigo_resolucion).toBe('RES-2024-01');
      expect(informe.totales).toEqual({
        total_semestres: 2,
        total_materias: 4,
        materias_obligatorias: 3,
        materias_optativas: 1,
        creditos_plan: 20,
        creditos_sumados_materias: 20,
        total_correlativas: 1,
        materias_con_requisito_creditos: 1,
        alumnos_cursando: 2,
        alumnos_aprobados: 2,
      });

      expect(informe.semestres).toHaveLength(2);
      expect(informe.semestres[0].numero_semestre).toBe(1);
      expect(informe.semestres[0].creditos_semestre).toBe(10);
      expect(informe.semestres[0].materias[0].alumnos_cursando).toBe(2);
      expect(informe.semestres[0].materias[0].alumnos_aprobados).toBe(2);
      expect(informe.semestres[0].materias[1].alumnos_cursando).toBe(1);
      expect(informe.semestres[0].materias[1].alumnos_aprobados).toBe(0);
      expect(informe.semestres[1].numero_semestre).toBe(2);
      expect(
        informe.semestres[1].materias[0].correlativas.map((c) => c.codigo),
      ).toEqual(['INF-101']);
      expect(informe.semestres[1].materias[1].creditos_minimos).toBe(10);
    });

    it('lanza NotFoundException si el plan no existe', async () => {
      planRepo.findOne.mockResolvedValueOnce(null);

      await expect(informesService.getInformeMalla(999)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('getAvanceEstudiante', () => {
    it('fuerza privacidad del rol ESTUDIANTE ignorando usuarioId ajeno', async () => {
      const estudiante = makeActor(15, RoleName.ESTUDIANTE);
      usuarioRepo.findOne.mockResolvedValueOnce(estudiante);

      const informe = await informesService.getAvanceEstudiante(
        1,
        999,
        estudiante,
      );

      expect(informe.estudiante.id).toBe(15);
      expect(usuarioRepo.findOne).toHaveBeenCalledWith({
        where: { id: 15 },
        relations: { rol: true },
      });
      expect(historialRepo.find).toHaveBeenCalledWith({
        where: { usuario_id: 15 },
        order: { periodo: 'ASC', id: 'ASC' },
      });
    });

    it('bloquea con ForbiddenException cuando el actor es DOCENTE', async () => {
      const docente = makeActor(8, RoleName.DOCENTE);

      await expect(
        informesService.getAvanceEstudiante(1, 15, docente),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('exige usuarioId cuando el actor no es ESTUDIANTE', async () => {
      const admin = makeActor(1, RoleName.ADMIN);

      await expect(
        informesService.getAvanceEstudiante(1, undefined, admin),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('calcula KPIs, promedio general y tabla agrupada por semestre', async () => {
      const admin = makeActor(1, RoleName.ADMIN);
      const estudiante = makeActor(15, RoleName.ESTUDIANTE);
      usuarioRepo.findOne.mockResolvedValueOnce(estudiante);

      const historial: HistorialAcademico[] = [
        {
          id: 1,
          usuario_id: 15,
          asignatura_id: 1,
          estado: EstadoHistorial.APROBADO,
          nota: 4,
          periodo: '2025-1',
          intento: 1,
        },
        {
          id: 2,
          usuario_id: 15,
          asignatura_id: 2,
          estado: EstadoHistorial.REPROBADO,
          nota: 2,
          periodo: '2025-1',
          intento: 1,
        },
      ] as HistorialAcademico[];

      historialRepo.find.mockResolvedValue(historial);

      const informe = await informesService.getAvanceEstudiante(1, 15, admin);

      expect(informe.resumen_kpi).toEqual({
        total_materias: 4,
        aprobadas: 1,
        convalidadas: 0,
        en_curso: 0,
        reprobadas: 1,
        habilitadas: 1, // INF-101 reprobada pero sin correlativas -> habilitada
        bloqueadas: 2, // INF-201 (por INF-101) y OPT-201 (por créditos 5 < 10)
        creditos_acumulados: 5,
        creditos_totales: 20,
        porcentaje_avance: 25,
        promedio_general: 3, // (4 + 2) / 2
      });

      expect(informe.semestres).toHaveLength(2);
      expect(informe.semestres[0].aprobadas).toBe(1);
      expect(informe.semestres[0].reprobadas).toBe(1);
      expect(informe.semestres[1].bloqueadas).toBe(2);
    });
  });

  describe('getResumenOferta', () => {
    it('agrega carreras, planes vigentes, asignaturas y correlativas por facultad', async () => {
      facultadRepo.find.mockResolvedValueOnce([
        { id: 1, codigo: 'FACyT', nombre: 'Ciencias y Tecnología', activo: true },
        { id: 2, codigo: 'FCE', nombre: 'Ciencias Económicas', activo: true },
      ] as Facultad[]);
      carreraRepo.find.mockResolvedValueOnce([
        { id: 10, facultad_id: 1, activo: true },
        { id: 11, facultad_id: 1, activo: false },
        { id: 20, facultad_id: 2, activo: true },
      ] as Carrera[]);
      planRepo.find.mockResolvedValueOnce([
        { id: 100, carrera_id: 10, vigente: true, total_creditos: 10 },
        { id: 101, carrera_id: 10, vigente: false, total_creditos: 10 },
        { id: 200, carrera_id: 20, vigente: true, total_creditos: 10 },
      ] as PlanEstudio[]);
      planAsigRepo.find.mockResolvedValueOnce([
        { id: 1001, plan_estudio_id: 100, asignatura_id: 1, asignatura: { creditos: 5 } },
        { id: 1002, plan_estudio_id: 100, asignatura_id: 2, asignatura: { creditos: 5 } },
        { id: 1003, plan_estudio_id: 101, asignatura_id: 2, asignatura: { creditos: 10 } },
        { id: 1004, plan_estudio_id: 200, asignatura_id: 3, asignatura: { creditos: 10 } },
        { id: 1005, plan_estudio_id: 200, asignatura_id: null, asignatura: null },
      ] as PlanAsignatura[]);
      corrRepo.find.mockResolvedValueOnce([
        { id: 1, plan_asignatura_id: 1002, requisito_plan_asignatura_id: 1001 },
      ] as Correlativa[]);
      asignaturaRepo.count.mockResolvedValueOnce(12);
      (usuarioRepo as unknown as { find: jest.Mock }).find.mockResolvedValueOnce([
        // Est 15: activo en plan 100 (5/10 cr) -> CURSANDO en FAC 1
        { id: 15, activo: true, plan_estudio_id: 100, rol: { nombre: RoleName.ESTUDIANTE } },
        // Est 17: inactivo en plan 100 (0/10 cr) -> INACTIVO en FAC 1
        { id: 17, activo: false, plan_estudio_id: 100, rol: { nombre: RoleName.ESTUDIANTE } },
        // Est 16: activo en plan 200 (10/10 cr) -> FINALIZADO en FAC 2
        { id: 16, activo: true, plan_estudio_id: 200, rol: { nombre: RoleName.ESTUDIANTE } },
      ]);
      historialRepo.find.mockResolvedValueOnce([
        {
          id: 1,
          usuario_id: 15,
          asignatura_id: 1,
          plan_estudio_id: 100,
          estado: EstadoHistorial.APROBADO,
        },
        {
          id: 2,
          usuario_id: 15,
          asignatura_id: 2,
          plan_estudio_id: 100,
          estado: EstadoHistorial.EN_CURSO,
        },
        {
          id: 3,
          usuario_id: 16,
          asignatura_id: 3,
          plan_estudio_id: 200,
          estado: EstadoHistorial.APROBADO,
        },
      ] as HistorialAcademico[]);

      const resumen = await informesService.getResumenOferta();

      expect(resumen.totales_generales).toEqual({
        total_facultades: 2,
        total_carreras: 3,
        carreras_activas: 2,
        total_planes: 3,
        planes_vigentes: 2,
        total_asignaturas_catalogo: 12,
        total_asignaturas_en_planes: 3,
        total_correlativas: 1,
        inscriptos: 3,
        cursando: 1,
        finalizados: 1,
        inactivos: 1,
        alumnos_cursando: 1,
      });

      expect(resumen.por_facultad).toEqual([
        {
          facultad_id: 1,
          codigo: 'FACyT',
          nombre: 'Ciencias y Tecnología',
          activa: true,
          total_carreras: 2,
          carreras_activas: 1,
          total_planes: 2,
          planes_vigentes: 1,
          total_asignaturas: 2,
          total_espacios_malla: 3,
          total_correlativas: 1,
          inscriptos: 2,
          cursando: 1,
          finalizados: 0,
          inactivos: 1,
          alumnos_cursando: 1,
        },
        {
          facultad_id: 2,
          codigo: 'FCE',
          nombre: 'Ciencias Económicas',
          activa: true,
          total_carreras: 1,
          carreras_activas: 1,
          total_planes: 1,
          planes_vigentes: 1,
          total_asignaturas: 1,
          total_espacios_malla: 2,
          total_correlativas: 0,
          inscriptos: 1,
          cursando: 0,
          finalizados: 1,
          inactivos: 0,
          alumnos_cursando: 0,
        },
      ]);
    });
  });
});
