import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { RoleName } from '../auth/constants/roles.constant';
import {
  EstadoHistorial,
  HistorialAcademico,
} from '../historial-academico/entities/historial-academico.entity';
import {
  PlanAsignatura,
  TipoPlanAsignatura,
} from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import { RequisitoCreditos } from '../prerrequisitos/entities/requisito-creditos.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { MallaDinamicaService } from './malla-dinamica.service';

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

function makePlan(): PlanEstudio {
  return {
    id: 1,
    codigo_resolucion: 'RES-2024-01',
    anio_vigencia: 2024,
    nombre_plan: 'Plan Ingeniería Informática 2024',
    total_creditos: 20,
    vigente: true,
    carrera_id: 10,
    carrera: {
      id: 10,
      codigo: 'INF',
      nombre: 'Ingeniería en Informática',
      titulo_otorgado: 'Ingeniero en Informática',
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
}

function makePlanAsignatura(
  id: number,
  asignaturaId: number,
  codigo: string,
  nombre: string,
  creditos: number,
  semestre: number,
  orden: number,
): PlanAsignatura {
  return {
    id,
    plan_estudio_id: 1,
    asignatura_id: asignaturaId,
    numero_semestre: semestre,
    tipo: TipoPlanAsignatura.OBLIGATORIA,
    orden,
    asignatura: {
      id: asignaturaId,
      codigo,
      nombre,
      creditos,
      horas_teoricas: 40,
      horas_practicas: 20,
      activo: true,
    } as Asignatura,
  } as PlanAsignatura;
}

describe('MallaDinamicaService', () => {
  let service: MallaDinamicaService;
  let planRepo: jest.Mocked<Pick<Repository<PlanEstudio>, 'find' | 'findOne'>>;
  let planAsigRepo: jest.Mocked<Pick<Repository<PlanAsignatura>, 'find'>>;
  let corrRepo: jest.Mocked<Pick<Repository<Correlativa>, 'find'>>;
  let reqCredRepo: jest.Mocked<Pick<Repository<RequisitoCreditos>, 'find'>>;
  let historialRepo: jest.Mocked<
    Pick<
      Repository<HistorialAcademico>,
      'find' | 'save' | 'insert' | 'update' | 'delete'
    >
  >;
  let usuarioRepo: jest.Mocked<
    Pick<Repository<Usuario>, 'existsBy' | 'findOne'>
  >;

  let materiasBase: PlanAsignatura[];
  let correlativasBase: Correlativa[];
  let reqCreditosBase: RequisitoCreditos[];

  beforeEach(() => {
    // M1 (sem 1, 5 cr) -> desbloquea M2 (sem 2, 5 cr) -> desbloquea M3 (sem 3, 5 cr)
    // M4 (sem 4, 5 cr) exige M2 y 10 créditos mínimos
    const m1 = makePlanAsignatura(101, 1, 'INFO-101', 'Algoritmos I', 5, 1, 1);
    const m2 = makePlanAsignatura(102, 2, 'INFO-120', 'Algoritmos II', 5, 2, 1);
    const m3 = makePlanAsignatura(103, 3, 'INFO-201', 'Estructuras', 5, 3, 1);
    const m4 = makePlanAsignatura(104, 4, 'INFO-301', 'Proyecto Final', 5, 4, 1);

    // Desordenado intencionalmente para verificar ordenamiento por semestre y orden
    materiasBase = [m4, m2, m1, m3];
    correlativasBase = [
      { id: 1, plan_asignatura_id: 102, requisito_plan_asignatura_id: 101 },
      { id: 2, plan_asignatura_id: 103, requisito_plan_asignatura_id: 102 },
      { id: 3, plan_asignatura_id: 104, requisito_plan_asignatura_id: 102 },
    ] as Correlativa[];
    reqCreditosBase = [
      { id: 1, plan_asignatura_id: 104, creditos_minimos: 10 },
    ] as RequisitoCreditos[];

    planRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(makePlan()),
    } as never;
    planAsigRepo = {
      find: jest.fn().mockResolvedValue(materiasBase),
    } as never;
    corrRepo = {
      find: jest.fn().mockResolvedValue(correlativasBase),
    } as never;
    reqCredRepo = {
      find: jest.fn().mockResolvedValue(reqCreditosBase),
    } as never;
    historialRepo = {
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn(),
      insert: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    } as never;
    usuarioRepo = {
      existsBy: jest.fn().mockResolvedValue(true),
      findOne: jest.fn().mockResolvedValue(null),
    } as never;

    service = new MallaDinamicaService(
      planRepo as unknown as Repository<PlanEstudio>,
      planAsigRepo as unknown as Repository<PlanAsignatura>,
      corrRepo as unknown as Repository<Correlativa>,
      reqCredRepo as unknown as Repository<RequisitoCreditos>,
      historialRepo as unknown as Repository<HistorialAcademico>,
      usuarioRepo as unknown as Repository<Usuario>,
    );
  });

  describe('getMallaPlan - lógica de habilitación y bloqueo', () => {
    it('ordena materias por semestre/orden y evalúa correlativas, créditos mínimos y desbloquea', async () => {
      // M1 APROBADO (5 cr), M2 REPROBADO (no suma créditos ni desbloquea M3/M4)
      historialRepo.find.mockResolvedValueOnce([
        {
          id: 1,
          usuario_id: 20,
          asignatura_id: 1,
          estado: EstadoHistorial.APROBADO,
          nota: 4,
          periodo: '2025-1',
          intento: 1,
        },
        {
          id: 2,
          usuario_id: 20,
          asignatura_id: 2,
          estado: EstadoHistorial.REPROBADO,
          nota: 1,
          periodo: '2025-2',
          intento: 1,
        },
      ] as HistorialAcademico[]);

      const result = await service.getMallaPlan(
        1,
        20,
        makeActor(1, RoleName.ADMIN),
      );

      expect(result.creditos_totales).toBe(20);
      expect(result.creditos_aprobados).toBe(5);
      expect(result.porcentaje_avance).toBe(25);
      expect(result.materias.map((m) => m.codigo)).toEqual([
        'INFO-101',
        'INFO-120',
        'INFO-201',
        'INFO-301',
      ]);

      const [m1, m2, m3, m4] = result.materias;

      expect(m1.estado).toBe('APROBADO');
      expect(m1.nota).toBe(4);
      expect(m1.periodo).toBe('2025-1');
      expect(m1.desbloquea.map((d) => d.codigo)).toEqual(['INFO-120']);
      expect(m1.motivos_bloqueo).toEqual([]);

      // Reprobada pero con correlativa INFO-101 aprobada -> queda HABILITADA para recursar
      expect(m2.estado).toBe('HABILITADA');
      expect(m2.ultimo_estado_historial).toBe(EstadoHistorial.REPROBADO);
      expect(m2.nota).toBe(1);
      expect(m2.periodo).toBe('2025-2');
      expect(m2.motivos_bloqueo).toEqual([]);
      expect(m2.desbloquea.map((d) => d.codigo)).toEqual([
        'INFO-201',
        'INFO-301',
      ]);

      // Bloqueada por correlativa INFO-120
      expect(m3.estado).toBe('BLOQUEADA');
      expect(m3.motivos_bloqueo).toEqual(['Falta aprobar: INFO-120']);

      // Bloqueada tanto por correlativa INFO-120 como por créditos mínimos (5 < 10)
      expect(m4.estado).toBe('BLOQUEADA');
      expect(m4.creditos_minimos).toBe(10);
      expect(m4.motivos_bloqueo).toEqual([
        'Falta aprobar: INFO-120',
        'Requiere 10 créditos (tiene 5)',
      ]);
    });

    it('acepta CONVALIDADO como requisito cumplido y resuelve múltiples intentos priorizando APROBADO/EN_CURSO', async () => {
      historialRepo.find.mockResolvedValueOnce([
        {
          id: 1,
          usuario_id: 20,
          asignatura_id: 1,
          estado: EstadoHistorial.CONVALIDADO,
          nota: null,
          periodo: '2025-1',
          intento: 1,
        },
        {
          id: 2,
          usuario_id: 20,
          asignatura_id: 2,
          estado: EstadoHistorial.REPROBADO,
          nota: 1,
          periodo: '2025-1',
          intento: 1,
        },
        {
          id: 3,
          usuario_id: 20,
          asignatura_id: 2,
          estado: EstadoHistorial.APROBADO,
          nota: 5,
          periodo: '2025-2',
          intento: 2,
        },
        {
          id: 4,
          usuario_id: 20,
          asignatura_id: 3,
          estado: EstadoHistorial.EN_CURSO,
          nota: null,
          periodo: '2026-1',
          intento: 1,
        },
      ] as HistorialAcademico[]);

      const result = await service.getMallaPlan(
        1,
        20,
        makeActor(1, RoleName.COORDINADOR),
      );

      expect(result.creditos_aprobados).toBe(10);
      expect(result.porcentaje_avance).toBe(50);

      const [m1, m2, m3, m4] = result.materias;
      expect(m1.estado).toBe('CONVALIDADO');
      expect(m2.estado).toBe('APROBADO');
      expect(m2.nota).toBe(5);
      expect(m3.estado).toBe('EN_CURSO');
      // M4 ahora cumple correlativa INFO-120 (APROBADO) y créditos mínimos (10 >= 10)
      expect(m4.estado).toBe('HABILITADA');
      expect(m4.motivos_bloqueo).toEqual([]);
    });

    it('lanza NotFoundException si el plan no existe', async () => {
      planRepo.findOne.mockResolvedValueOnce(null);

      await expect(
        service.getMallaPlan(999, 20, makeActor(1, RoleName.ADMIN)),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('lanza NotFoundException si un usuarioId especificado no existe', async () => {
      usuarioRepo.existsBy.mockResolvedValueOnce(false);

      await expect(
        service.getMallaPlan(1, 999, makeActor(1, RoleName.ADMIN)),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('getMallaPlan - privacidad del rol ESTUDIANTE', () => {
    it('fuerza usuarioId al propio req.user.id cuando el actor es ESTUDIANTE', async () => {
      const estudiante = makeActor(15, RoleName.ESTUDIANTE);

      const result = await service.getMallaPlan(1, 999, estudiante);

      expect(result.usuario_id).toBe(15);
      expect(historialRepo.find).toHaveBeenCalledWith({
        where: { usuario_id: 15 },
        order: { periodo: 'ASC', id: 'ASC' },
      });
      expect(usuarioRepo.existsBy).not.toHaveBeenCalled();
    });

    it('respeta usuarioId enviado por ADMIN', async () => {
      const admin = makeActor(1, RoleName.ADMIN);

      const result = await service.getMallaPlan(1, 42, admin);

      expect(result.usuario_id).toBe(42);
      expect(historialRepo.find).toHaveBeenCalledWith({
        where: { usuario_id: 42 },
        order: { periodo: 'ASC', id: 'ASC' },
      });
    });

    it('permite a ADMIN consultar el plan sin usuarioId (evaluación base sin historial)', async () => {
      const admin = makeActor(1, RoleName.ADMIN);

      const result = await service.getMallaPlan(1, undefined, admin);

      expect(result.usuario_id).toBeNull();
      expect(result.creditos_aprobados).toBe(0);
      expect(historialRepo.find).not.toHaveBeenCalled();
      expect(result.materias[0].estado).toBe('HABILITADA');
      expect(result.materias[1].estado).toBe('BLOQUEADA');
    });

    it('ignora usuarioId cuando el actor es DOCENTE y devuelve el estado base sin historial personal', async () => {
      const docente = makeActor(8, RoleName.DOCENTE);

      const result = await service.getMallaPlan(1, 999, docente);

      expect(result.usuario_id).toBeNull();
      expect(result.creditos_aprobados).toBe(0);
      expect(historialRepo.find).not.toHaveBeenCalled();
      expect(usuarioRepo.existsBy).not.toHaveBeenCalled();
      expect(result.materias[0].estado).toBe('HABILITADA');
      expect(result.materias[1].estado).toBe('BLOQUEADA');
    });
  });

  describe('simular - simulación en memoria', () => {
    it('calcula estados simulados, créditos y motivos de bloqueo sin tocar historial_academico', async () => {
      const sim = await service.simular({
        plan_estudio_id: 1,
        asignaturas_aprobadas_ids: [1, 1], // duplicado a propósito
      });

      expect(sim.creditos_totales).toBe(20);
      expect(sim.creditos_aprobados_simulados).toBe(5);
      expect(sim.porcentaje_avance).toBe(25);
      expect(sim.resumen).toEqual({
        aprobadas_simuladas: 1,
        habilitadas: 1,
        bloqueadas: 2,
        total_materias: 4,
      });

      const [m1, m2, m3, m4] = sim.materias;
      expect(m1.estado).toBe('APROBADO_SIMULADO');
      expect(m2.estado).toBe('HABILITADA');
      expect(m3.estado).toBe('BLOQUEADA');
      expect(m3.motivos_bloqueo).toEqual(['Falta aprobar: INFO-120']);
      expect(m4.estado).toBe('BLOQUEADA');
      expect(m4.motivos_bloqueo).toEqual([
        'Falta aprobar: INFO-120',
        'Requiere 10 créditos (tiene 5)',
      ]);

      // Verificación estricta: jamás consulta ni escribe en historial_academico
      expect(historialRepo.find).not.toHaveBeenCalled();
      expect(historialRepo.save).not.toHaveBeenCalled();
      expect(historialRepo.insert).not.toHaveBeenCalled();
      expect(historialRepo.update).not.toHaveBeenCalled();
      expect(historialRepo.delete).not.toHaveBeenCalled();
    });

    it('desbloquea materias por correlativa y por créditos mínimos al simular aprobaciones suficientes', async () => {
      const sim = await service.simular({
        plan_estudio_id: 1,
        asignaturas_aprobadas_ids: [1, 2],
      });

      expect(sim.creditos_aprobados_simulados).toBe(10);
      expect(sim.porcentaje_avance).toBe(50);
      expect(sim.resumen).toEqual({
        aprobadas_simuladas: 2,
        habilitadas: 2,
        bloqueadas: 0,
        total_materias: 4,
      });
      expect(sim.materias.map((m) => m.estado)).toEqual([
        'APROBADO_SIMULADO',
        'APROBADO_SIMULADO',
        'HABILITADA',
        'HABILITADA',
      ]);
      expect(historialRepo.save).not.toHaveBeenCalled();
    });

    it('lanza NotFoundException al simular sobre un plan inexistente', async () => {
      planRepo.findOne.mockResolvedValueOnce(null);

      await expect(
        service.simular({ plan_estudio_id: 404, asignaturas_aprobadas_ids: [] }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('getMisPlanes', () => {
    it('devuelve el plan principal primero seguido de otros planes distintos con historial', async () => {
      const estudiante = makeActor(15, RoleName.ESTUDIANTE);
      usuarioRepo.findOne.mockResolvedValueOnce({
        id: 15,
        plan_estudio_id: 20,
      } as Usuario);
      historialRepo.find.mockResolvedValueOnce([
        { id: 1, usuario_id: 15, asignatura_id: 1, plan_estudio_id: 10 },
        { id: 2, usuario_id: 15, asignatura_id: 2, plan_estudio_id: 20 }, // duplicado con plan principal
      ] as HistorialAcademico[]);

      const plan10 = {
        id: 10,
        nombre_plan: 'Plan Anterior',
        carrera: { id: 1, nombre: 'Carrera A', facultad: { id: 1, nombre: 'FAC 1' } },
      } as PlanEstudio;
      const plan20 = {
        id: 20,
        nombre_plan: 'Plan Principal',
        carrera: { id: 2, nombre: 'Carrera B', facultad: { id: 1, nombre: 'FAC 1' } },
      } as PlanEstudio;

      planRepo.find.mockResolvedValueOnce([plan10, plan20]);

      const planes = await service.getMisPlanes(estudiante);

      expect(planes.map((p) => p.id)).toEqual([20, 10]);
      expect(planRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          relations: { carrera: { facultad: true } },
        }),
      );
    });

    it('devuelve arreglo vacío si el usuario no tiene plan principal ni historial', async () => {
      const estudiante = makeActor(15, RoleName.ESTUDIANTE);
      usuarioRepo.findOne.mockResolvedValueOnce({
        id: 15,
        plan_estudio_id: null,
      } as Usuario);
      historialRepo.find.mockResolvedValueOnce([]);

      const planes = await service.getMisPlanes(estudiante);

      expect(planes).toEqual([]);
      expect(planRepo.find).not.toHaveBeenCalled();
    });
  });
});
