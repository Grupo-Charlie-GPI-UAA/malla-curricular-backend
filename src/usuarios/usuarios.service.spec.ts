import { ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { RoleName } from '../auth/constants/roles.constant';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Rol } from '../roles/entities/rol.entity';
import { Usuario } from './entities/usuario.entity';
import { UsuariosService } from './usuarios.service';

function makeRol(id: number, nombre: string): Rol {
  return { id, nombre, activo: true, es_sistema: true } as Rol;
}

function makeUsuario(id: number, rol: Rol): Usuario {
  return {
    id,
    nombre_completo: `Usuario ${id}`,
    ci: `CI-${id}`,
    email: `user${id}@uaa.edu.py`,
    activo: true,
    rol_id: rol.id,
    rol,
    plan_estudio_id: null,
    plan_estudio: null,
  } as Usuario;
}

describe('UsuariosService (cierre O-02 para SECRETARIA y plan_estudio_id)', () => {
  let service: UsuariosService;
  let usuarioRepo: jest.Mocked<
    Pick<Repository<Usuario>, 'findOne' | 'create' | 'save' | 'remove'>
  >;
  let rolRepo: jest.Mocked<Pick<Repository<Rol>, 'findOne'>>;
  let planEstudioRepo: jest.Mocked<Pick<Repository<PlanEstudio>, 'findOne'>>;

  const rolAdmin = makeRol(1, RoleName.ADMIN);
  const rolCoordinador = makeRol(2, RoleName.COORDINADOR);
  const rolSecretaria = makeRol(3, RoleName.SECRETARIA);
  const rolEstudiante = makeRol(5, RoleName.ESTUDIANTE);

  const actorSecretaria = makeUsuario(30, rolSecretaria);
  const actorAdmin = makeUsuario(10, rolAdmin);

  beforeEach(() => {
    usuarioRepo = {
      findOne: jest.fn(),
      create: jest.fn((data) => ({ id: 99, ...data }) as Usuario),
      save: jest.fn((u) => Promise.resolve(u as Usuario)),
      remove: jest.fn((u) => Promise.resolve(u as Usuario)),
    } as never;

    rolRepo = {
      findOne: jest.fn(),
    } as never;

    planEstudioRepo = {
      findOne: jest.fn().mockResolvedValue({
        id: 7,
        nombre_plan: 'Plan Informática',
      } as PlanEstudio),
    } as never;

    service = new UsuariosService(
      usuarioRepo as unknown as Repository<Usuario>,
      rolRepo as unknown as Repository<Rol>,
      planEstudioRepo as unknown as Repository<PlanEstudio>,
    );
  });

  it('prohíbe a SECRETARIA cambiar rol_id de otro usuario (O-02)', async () => {
    const objetivo = makeUsuario(50, rolEstudiante);
    usuarioRepo.findOne.mockResolvedValueOnce(objetivo);

    await expect(
      service.update(50, { rol_id: rolCoordinador.id }, actorSecretaria),
    ).rejects.toThrow(
      new ForbiddenException(
        'Secretaría no tiene permisos para modificar roles de usuarios',
      ),
    );
    expect(usuarioRepo.save).not.toHaveBeenCalled();
  });

  it('prohíbe a SECRETARIA cambiar su propio rol_id (O-02)', async () => {
    usuarioRepo.findOne.mockResolvedValueOnce(actorSecretaria);

    await expect(
      service.update(
        actorSecretaria.id,
        { rol_id: rolCoordinador.id },
        actorSecretaria,
      ),
    ).rejects.toThrow(
      new ForbiddenException(
        'Secretaría no tiene permisos para modificar roles de usuarios',
      ),
    );
    expect(usuarioRepo.save).not.toHaveBeenCalled();
  });

  it('prohíbe a SECRETARIA editar un usuario con rol ADMIN', async () => {
    usuarioRepo.findOne.mockResolvedValueOnce(actorAdmin);

    await expect(
      service.update(
        actorAdmin.id,
        { nombre_completo: 'Nuevo Nombre' },
        actorSecretaria,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('prohíbe a SECRETARIA eliminar usuarios', async () => {
    await expect(service.remove(50, actorSecretaria)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('prohíbe a SECRETARIA crear un usuario con rol ADMIN', async () => {
    rolRepo.findOne.mockResolvedValueOnce(rolAdmin);
    usuarioRepo.findOne.mockResolvedValue(null);

    await expect(
      service.create(
        {
          nombre_completo: 'Nuevo Admin',
          ci: '9999999',
          email: 'nuevo.admin@uaa.edu.py',
          password: 'Password123',
          rol_id: rolAdmin.id,
        },
        actorSecretaria,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('permite a SECRETARIA actualizar datos de un estudiante sin cambiar rol_id', async () => {
    const objetivo = makeUsuario(50, rolEstudiante);
    const actualizado = Object.assign(makeUsuario(50, rolEstudiante), {
      nombre_completo: 'Editado',
    });
    usuarioRepo.findOne
      .mockResolvedValueOnce(objetivo)
      .mockResolvedValueOnce(actualizado);

    const result = await service.update(
      50,
      { nombre_completo: 'Editado', rol_id: rolEstudiante.id },
      actorSecretaria,
    );

    expect(result.nombre_completo).toBe('Editado');
    expect(usuarioRepo.save).toHaveBeenCalled();
  });

  it('permite a ADMIN cambiar el rol_id de un usuario', async () => {
    const objetivo = makeUsuario(50, rolEstudiante);
    const actualizado = makeUsuario(50, rolCoordinador);
    usuarioRepo.findOne
      .mockResolvedValueOnce(objetivo)
      .mockResolvedValueOnce(actualizado);
    rolRepo.findOne.mockResolvedValueOnce(rolCoordinador);

    const result = await service.update(
      50,
      { rol_id: rolCoordinador.id },
      actorAdmin,
    );

    expect(result.rol_id).toBe(rolCoordinador.id);
    expect(usuarioRepo.save).toHaveBeenCalled();
  });
});
