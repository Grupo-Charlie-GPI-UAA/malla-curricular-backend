import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { RoleName } from '../auth/constants/roles.constant';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import { RequisitoCreditos } from '../prerrequisitos/entities/requisito-creditos.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { PERIODO_HISTORIAL_REGEX } from './dto/create-historial-academico.dto';
import {
  EstadoHistorial,
  HistorialAcademico,
} from './entities/historial-academico.entity';
import { HistorialAcademicoService } from './historial-academico.service';

function makeActor(id: number, rolNombre: RoleName): Usuario {
  return {
    id,
    rol: { id: 1, nombre: rolNombre },
  } as Usuario;
}

describe('HistorialAcademicoService (privacidad, duplicados, Nota <-> Estado y períodos)', () => {
  let service: HistorialAcademicoService;
  let repo: jest.Mocked<
    Pick<
      Repository<HistorialAcademico>,
      'find' | 'findOneBy' | 'update' | 'create' | 'save' | 'existsBy'
    >
  >;
  let usuariosRepo: jest.Mocked<
    Pick<Repository<Usuario>, 'existsBy' | 'findOneBy'>
  >;
  let asignaturasRepo: jest.Mocked<
    Pick<Repository<Asignatura>, 'existsBy' | 'findOneBy'>
  >;
  let planesRepo: jest.Mocked<Pick<Repository<PlanEstudio>, 'existsBy'>>;
  let planAsigRepo: jest.Mocked<Pick<Repository<PlanAsignatura>, 'find'>>;
  let corrRepo: jest.Mocked<Pick<Repository<Correlativa>, 'find'>>;
  let reqCredRepo: jest.Mocked<Pick<Repository<RequisitoCreditos>, 'find'>>;

  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([]),
      findOneBy: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      create: jest.fn((data) => ({ id: 100, ...data }) as HistorialAcademico),
      save: jest.fn((entity) => Promise.resolve(entity as HistorialAcademico)),
      existsBy: jest.fn().mockResolvedValue(false),
    } as never;

    usuariosRepo = {
      existsBy: jest.fn().mockResolvedValue(true),
      findOneBy: jest.fn().mockResolvedValue({ id: 15 } as Usuario),
    } as never;

    asignaturasRepo = {
      existsBy: jest.fn().mockResolvedValue(true),
      findOneBy: jest.fn().mockResolvedValue({ id: 10 } as Asignatura),
    } as never;

    planesRepo = {
      existsBy: jest.fn().mockResolvedValue(true),
    } as never;

    planAsigRepo = {
      find: jest.fn().mockResolvedValue([{ id: 1, asignatura_id: 10 }] as PlanAsignatura[]),
    } as never;

    corrRepo = {
      find: jest.fn().mockResolvedValue([]),
    } as never;

    reqCredRepo = {
      find: jest.fn().mockResolvedValue([]),
    } as never;

    service = new HistorialAcademicoService(
      repo as unknown as Repository<HistorialAcademico>,
      usuariosRepo as unknown as Repository<Usuario>,
      asignaturasRepo as unknown as Repository<Asignatura>,
      planesRepo as unknown as Repository<PlanEstudio>,
      planAsigRepo as unknown as Repository<PlanAsignatura>,
      corrRepo as unknown as Repository<Correlativa>,
      reqCredRepo as unknown as Repository<RequisitoCreditos>,
    );
  });

  it('findAll fuerza usuario_id al ID propio cuando el actor es ESTUDIANTE', async () => {
    const estudiante = makeActor(15, RoleName.ESTUDIANTE);

    await service.findAll(99, '2026-1', EstadoHistorial.APROBADO, estudiante);

    expect(repo.find).toHaveBeenCalledWith({
      where: {
        usuario_id: 15,
        periodo: '2026-1',
        estado: EstadoHistorial.APROBADO,
      },
      order: { periodo: 'ASC', id: 'ASC' },
    });
  });

  it('findAll respeta el filtro usuario_id enviado por ADMIN', async () => {
    const admin = makeActor(1, RoleName.ADMIN);

    await service.findAll(99, undefined, undefined, admin);

    expect(repo.find).toHaveBeenCalledWith({
      where: { usuario_id: 99 },
      order: { periodo: 'ASC', id: 'ASC' },
    });
  });

  it('findOne bloquea con 403 cuando ESTUDIANTE consulta un registro ajeno', async () => {
    repo.findOneBy.mockResolvedValueOnce({
      id: 7,
      usuario_id: 99,
    } as HistorialAcademico);

    await expect(
      service.findOne(7, makeActor(15, RoleName.ESTUDIANTE)),
    ).rejects.toThrow(
      new ForbiddenException(
        'No tiene permisos para consultar el historial de otro estudiante',
      ),
    );
  });

  it('findOne permite a ESTUDIANTE consultar su propio registro', async () => {
    const propio = { id: 7, usuario_id: 15 } as HistorialAcademico;
    repo.findOneBy.mockResolvedValueOnce(propio);

    const result = await service.findOne(7, makeActor(15, RoleName.ESTUDIANTE));
    expect(result).toBe(propio);
  });

  it('update lanza 409 ConflictException ante error PostgreSQL 23505', async () => {
    repo.findOneBy.mockResolvedValueOnce({
      id: 7,
      usuario_id: 15,
    } as HistorialAcademico);
    repo.update.mockRejectedValueOnce({ code: '23505' });

    await expect(service.update(7, { periodo: '2026-1' })).rejects.toThrow(
      new ConflictException(
        'Ya existe un registro de historial académico para ese estudiante, asignatura y período',
      ),
    );
  });

  describe('Regla automática Nota <-> Estado y formato de período', () => {
    it('acepta formatos de período 2026/Otoño, 2026/Primavera y compatibilidad 2026-1', () => {
      expect(PERIODO_HISTORIAL_REGEX.test('2026/Otoño')).toBe(true);
      expect(PERIODO_HISTORIAL_REGEX.test('2026/Primavera')).toBe(true);
      expect(PERIODO_HISTORIAL_REGEX.test('2026-1')).toBe(true);
      expect(PERIODO_HISTORIAL_REGEX.test('2025-2')).toBe(true);
      expect(PERIODO_HISTORIAL_REGEX.test('2026/Verano')).toBe(false);
      expect(PERIODO_HISTORIAL_REGEX.test('26-1')).toBe(false);
    });

    it('create fuerza nota=null cuando estado es EN_CURSO', async () => {
      repo.findOneBy.mockResolvedValueOnce({
        id: 100,
        estado: EstadoHistorial.EN_CURSO,
        nota: null,
      } as HistorialAcademico);

      await service.create({
        usuario_id: 15,
        asignatura_id: 10,
        plan_estudio_id: 1,
        periodo: '2026/Otoño',
        estado: EstadoHistorial.EN_CURSO,
        nota: 4,
      });

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          estado: EstadoHistorial.EN_CURSO,
          nota: null,
          periodo: '2026/Otoño',
        }),
      );
    });

    it('create fuerza estado=APROBADO cuando nota >= 2 aunque se envíe REPROBADO', async () => {
      repo.findOneBy.mockResolvedValueOnce({
        id: 100,
        estado: EstadoHistorial.APROBADO,
        nota: 3,
      } as HistorialAcademico);

      await service.create({
        usuario_id: 15,
        asignatura_id: 10,
        plan_estudio_id: 1,
        periodo: '2026/Primavera',
        estado: EstadoHistorial.REPROBADO,
        nota: 3,
      });

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          estado: EstadoHistorial.APROBADO,
          nota: 3,
        }),
      );
    });

    it('create fuerza estado=REPROBADO cuando nota < 2 aunque se envíe APROBADO', async () => {
      repo.findOneBy.mockResolvedValueOnce({
        id: 100,
        estado: EstadoHistorial.REPROBADO,
        nota: 1.5,
      } as HistorialAcademico);

      await service.create({
        usuario_id: 15,
        asignatura_id: 10,
        plan_estudio_id: 1,
        periodo: '2026/Otoño',
        estado: EstadoHistorial.APROBADO,
        nota: 1.5,
      });

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          estado: EstadoHistorial.REPROBADO,
          nota: 1.5,
        }),
      );
    });

    it('create respeta CONVALIDADO libre con nota opcional', async () => {
      repo.findOneBy.mockResolvedValueOnce({
        id: 100,
        estado: EstadoHistorial.CONVALIDADO,
        nota: null,
      } as HistorialAcademico);

      await service.create({
        usuario_id: 15,
        asignatura_id: 10,
        plan_estudio_id: 1,
        periodo: '2026/Otoño',
        estado: EstadoHistorial.CONVALIDADO,
      });

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          estado: EstadoHistorial.CONVALIDADO,
          nota: null,
        }),
      );
    });

    it('update normaliza nota y estado (calificar EN_CURSO y limpiar nota al pasar a EN_CURSO)', async () => {
      // Calificar un registro EN_CURSO enviando solo nota=4 -> pasa a APROBADO
      repo.findOneBy
        .mockResolvedValueOnce({
          id: 7,
          usuario_id: 15,
          estado: EstadoHistorial.EN_CURSO,
          nota: null,
        } as HistorialAcademico)
        .mockResolvedValueOnce({
          id: 7,
          usuario_id: 15,
          estado: EstadoHistorial.APROBADO,
          nota: 4,
        } as HistorialAcademico);

      await service.update(7, { nota: 4 });
      expect(repo.update).toHaveBeenCalledWith(7, {
        estado: EstadoHistorial.APROBADO,
        nota: 4,
      });

      // Pasar a EN_CURSO limpia nota a null
      repo.findOneBy
        .mockResolvedValueOnce({
          id: 7,
          usuario_id: 15,
          estado: EstadoHistorial.APROBADO,
          nota: 4,
        } as HistorialAcademico)
        .mockResolvedValueOnce({
          id: 7,
          usuario_id: 15,
          estado: EstadoHistorial.EN_CURSO,
          nota: null,
        } as HistorialAcademico);

      await service.update(7, { estado: EstadoHistorial.EN_CURSO });
      expect(repo.update).toHaveBeenCalledWith(7, {
        estado: EstadoHistorial.EN_CURSO,
        nota: null,
      });
    });

    it('importar aplica normalización Nota <-> Estado y acepta 2026/Otoño y 2026/Primavera', async () => {
      const resultado = await service.importar([
        {
          email: 'est@uaa.edu.py',
          codigo_asignatura: 'INF-101',
          plan_estudio_id: 1,
          periodo: '2026/Otoño',
          estado: EstadoHistorial.REPROBADO,
          nota: 4,
        },
        {
          email: 'est@uaa.edu.py',
          codigo_asignatura: 'INF-102',
          plan_estudio_id: 1,
          periodo: '2026/Primavera',
          estado: EstadoHistorial.EN_CURSO,
          nota: 5,
        },
      ]);

      expect(resultado.importados).toBe(2);
      expect(resultado.rechazados).toEqual([]);
      expect(repo.create).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          periodo: '2026/Otoño',
          estado: EstadoHistorial.APROBADO,
          nota: 4,
        }),
      );
      expect(repo.create).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          periodo: '2026/Primavera',
          estado: EstadoHistorial.EN_CURSO,
          nota: null,
        }),
      );
    });
  });
});
