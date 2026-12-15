import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import {
  DEFAULT_EMPTY_PERMISSIONS,
  SYSTEM_ROLE_PERMISSIONS,
  RoleName,
} from '../auth/constants/roles.constant';
import { Rol } from './entities/rol.entity';
import { RolesService } from './roles.service';

describe('RolesService (roles base protegidos y roles dinámicos)', () => {
  let service: RolesService;
  let rolRepo: jest.Mocked<
    Pick<Repository<Rol>, 'find' | 'findOne' | 'create' | 'save' | 'remove'>
  >;

  beforeEach(() => {
    rolRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((data) => ({ id: 10, ...data }) as Rol),
      save: jest.fn((rol) => Promise.resolve(rol as Rol)),
      remove: jest.fn((rol) => Promise.resolve(rol as Rol)),
    } as never;

    service = new RolesService(rolRepo as unknown as Repository<Rol>);
  });

  it('lanza 409 ConflictException al intentar editar un rol con es_sistema = true', async () => {
    rolRepo.findOne.mockResolvedValueOnce({
      id: 1,
      nombre: RoleName.ADMIN,
      activo: true,
      es_sistema: true,
      permisos: SYSTEM_ROLE_PERMISSIONS[RoleName.ADMIN],
    } as Rol);

    await expect(
      service.update(1, { descripcion: 'Intento de cambio' }),
    ).rejects.toThrow(
      new ConflictException(
        'Los roles preestablecidos del sistema están protegidos y no pueden modificarse ni eliminarse',
      ),
    );
    expect(rolRepo.save).not.toHaveBeenCalled();
  });

  it('lanza 409 ConflictException al intentar eliminar un rol con es_sistema = true', async () => {
    rolRepo.findOne.mockResolvedValueOnce({
      id: 2,
      nombre: RoleName.COORDINADOR,
      activo: true,
      es_sistema: true,
      permisos: SYSTEM_ROLE_PERMISSIONS[RoleName.COORDINADOR],
    } as Rol);

    await expect(service.remove(2)).rejects.toThrow(
      new ConflictException(
        'Los roles preestablecidos del sistema están protegidos y no pueden modificarse ni eliminarse',
      ),
    );
    expect(rolRepo.remove).not.toHaveBeenCalled();
  });

  it('crea un rol dinámico (es_sistema = false) inicializando en NONE los módulos omitidos', async () => {
    const creado = await service.create({
      nombre: 'auditor_academico',
      descripcion: 'Consulta de informes y mallas',
      permisos: {
        informes: 'READ',
        malla_dinamica: 'READ',
        asignaturas: 'READ',
      },
    });

    expect(creado.nombre).toBe('AUDITOR_ACADEMICO');
    expect(creado.es_sistema).toBe(false);
    expect(creado.permisos).toEqual({
      ...DEFAULT_EMPTY_PERMISSIONS,
      asignaturas: 'READ',
      malla_dinamica: 'READ',
      informes: 'READ',
    });
  });

  it('crea un rol dinámico con todos los permisos en NONE cuando no se envía permisos', async () => {
    const creado = await service.create({
      nombre: 'invitado',
    });

    expect(creado.es_sistema).toBe(false);
    expect(creado.permisos).toEqual(DEFAULT_EMPTY_PERMISSIONS);
  });

  it('rechaza permisos WRITE en malla_dinamica o informes al crear un rol personalizado', async () => {
    await expect(
      service.create({
        nombre: 'CUSTOM_BAD',
        permisos: {
          malla_dinamica: 'WRITE' as never,
        },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.create({
        nombre: 'CUSTOM_BAD_2',
        permisos: {
          informes: 'WRITE' as never,
        },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('permite actualizar y eliminar un rol personalizado (es_sistema = false)', async () => {
    const rolPersonalizado: Rol = {
      id: 20,
      nombre: 'TUTOR',
      descripcion: 'Tutor de carrera',
      activo: true,
      es_sistema: false,
      permisos: { ...DEFAULT_EMPTY_PERMISSIONS, historial: 'READ' },
      usuarios: [],
    };
    rolRepo.findOne.mockResolvedValueOnce(rolPersonalizado);

    const actualizado = await service.update(20, {
      permisos: { informes: 'READ', historial: 'WRITE' },
    });

    expect(actualizado.permisos).toEqual({
      ...DEFAULT_EMPTY_PERMISSIONS,
      historial: 'WRITE',
      informes: 'READ',
    });

    rolRepo.findOne.mockResolvedValueOnce(rolPersonalizado);
    const eliminado = await service.remove(20);
    expect(eliminado.id).toBe(20);
    expect(rolRepo.remove).toHaveBeenCalledWith(rolPersonalizado);
  });

  it('lanza NotFoundException si el rol no existe', async () => {
    await expect(service.findOne(999)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
