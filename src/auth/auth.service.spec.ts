import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { RoleName, SYSTEM_ROLE_PERMISSIONS } from './constants/roles.constant';
import { AuthService } from './auth.service';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import type { UsuariosService } from '../usuarios/usuarios.service';

describe('AuthService (login case-insensitive)', () => {
  it('normaliza email con trim().toLowerCase() antes de consultar en BD', async () => {
    const passwordHash = await bcrypt.hash('Uaa2026*', 4);
    const usuarioMock = {
      id: 42,
      nombre_completo: 'Mauro Daniel Silvero Riveros',
      ci: '4100001',
      email: 'est_facyt_mdsr_1@uaa.edu.py',
      password_hash: passwordHash,
      activo: true,
      rol_id: 5,
      rol: {
        id: 5,
        nombre: RoleName.ESTUDIANTE,
        es_sistema: true,
        permisos: SYSTEM_ROLE_PERMISSIONS[RoleName.ESTUDIANTE],
      },
      plan_estudio_id: 1,
      plan_estudio: { id: 1, nombre_plan: 'Plan Informática' },
    } as unknown as Usuario;

    const findByEmailWithPassword = jest.fn().mockResolvedValue(usuarioMock);
    const usuariosService = {
      findByEmailWithPassword,
      findOne: jest.fn().mockResolvedValue(usuarioMock),
    } as unknown as UsuariosService;

    const jwtService = {
      signAsync: jest.fn().mockResolvedValue('mock-jwt-token'),
    } as unknown as JwtService;

    const service = new AuthService(usuariosService, jwtService);

    const result = await service.login({
      email: '  Est_FACYT_MdSr_1@UAA.edu.py  ',
      password: 'Uaa2026*',
    });

    expect(findByEmailWithPassword).toHaveBeenCalledWith(
      'est_facyt_mdsr_1@uaa.edu.py',
    );
    expect(result.access_token).toBe('mock-jwt-token');
    expect(result.usuario.email).toBe('est_facyt_mdsr_1@uaa.edu.py');
    expect(result.usuario.rol_nombre).toBe(RoleName.ESTUDIANTE);
    expect(result.usuario.plan_estudio_id).toBe(1);
  });
});
