import { Repository } from 'typeorm';
import { HistorialAcademico } from '../historial-academico/entities/historial-academico.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { AsignaturasService } from './asignaturas.service';
import { Asignatura } from './entities/asignatura.entity';

describe('AsignaturasService (alumnos_cursando y alumnos_aprobados)', () => {
  it('findAll devuelve alumnos_cursando y alumnos_aprobados por asignatura', async () => {
    const asignaturas: Asignatura[] = [
      { id: 1, codigo: 'INF-101', nombre: 'Algoritmos I', creditos: 5 } as Asignatura,
      { id: 2, codigo: 'INF-102', nombre: 'Algoritmos II', creditos: 5 } as Asignatura,
    ];

    const asignaturaRepo = {
      find: jest.fn().mockResolvedValue(asignaturas),
    } as unknown as Repository<Asignatura>;

    const planAsigRepo = {} as unknown as Repository<PlanAsignatura>;

    let qbCalls = 0;
    const historialRepo = {
      createQueryBuilder: jest.fn(() => {
        qbCalls++;
        const rows =
          qbCalls === 1
            ? [{ asignatura_id: '1', total: '3' }] // EN_CURSO
            : [
                { asignatura_id: '1', total: '12' },
                { asignatura_id: '2', total: '5' },
              ]; // APROBADO / CONVALIDADO
        return {
          select: jest.fn().mockReturnThis(),
          addSelect: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          groupBy: jest.fn().mockReturnThis(),
          getRawMany: jest.fn().mockResolvedValue(rows),
        };
      }),
    } as unknown as Repository<HistorialAcademico>;

    const service = new AsignaturasService(
      asignaturaRepo,
      planAsigRepo,
      historialRepo,
    );

    const result = await service.findAll();

    expect(result).toHaveLength(2);
    expect(result[0].alumnos_cursando).toBe(3);
    expect(result[0].alumnos_aprobados).toBe(12);
    expect(result[1].alumnos_cursando).toBe(0);
    expect(result[1].alumnos_aprobados).toBe(5);
  });
});
