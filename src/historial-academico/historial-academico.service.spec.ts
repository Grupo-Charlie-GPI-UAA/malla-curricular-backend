import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { RoleName } from '../auth/constants/roles.constant';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import { RequisitoCreditos } from '../prerrequisitos/entities/requisito-creditos.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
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

describe('HistorialAcademicoService (privacidad ESTUDIANTE y duplicados en update)', () => {
  let service: HistorialAcademicoService;
  let repo: jest.Mocked<
    Pick<Repository<HistorialAcademico>, 'find' | 'findOneBy' | 'update'>
  >;

  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([]),
      findOneBy: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    } as never;

    service = new HistorialAcademicoService(
      repo as unknown as Repository<HistorialAcademico>,
      {} as Repository<Usuario>,
      {} as Repository<Asignatura>,
      {} as Repository<PlanEstudio>,
      {} as Repository<PlanAsignatura>,
      {} as Repository<Correlativa>,
      {} as Repository<RequisitoCreditos>,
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
});
