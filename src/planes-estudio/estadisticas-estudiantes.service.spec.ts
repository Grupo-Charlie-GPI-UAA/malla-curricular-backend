import { RoleName } from '../auth/constants/roles.constant';
import { EstadoHistorial } from '../historial-academico/entities/historial-academico.entity';
import { calcularMetricasEstudiantes } from './estadisticas-estudiantes.service';

describe('calcularMetricasEstudiantes (inscriptos / cursando / finalizados / inactivos)', () => {
  it('clasifica correctamente por plan, carrera, facultad y global garantizando inscriptos === cursando + finalizados + inactivos', () => {
    const resumen = calcularMetricasEstudiantes({
      carreras: [
        { id: 10, facultad_id: 1 },
        { id: 20, facultad_id: 2 },
      ],
      planes: [
        { id: 100, carrera_id: 10, total_creditos: 10 }, // Plan A (FAC 1)
        { id: 101, carrera_id: 10, total_creditos: 10 }, // Plan B misma carrera (FAC 1)
        { id: 200, carrera_id: 20, total_creditos: 10 }, // Plan C (FAC 2)
      ],
      planAsignaturas: [
        { plan_estudio_id: 100, asignatura_id: 1, asignatura: { creditos: 5 } },
        { plan_estudio_id: 100, asignatura_id: 2, asignatura: { creditos: 5 } },
        { plan_estudio_id: 101, asignatura_id: 3, asignatura: { creditos: 10 } },
        { plan_estudio_id: 200, asignatura_id: 4, asignatura: { creditos: 5 } },
      ],
      estudiantes: [
        // Est 1: activo, plan principal 100, completó 10/10 créditos (APROBADO + CONVALIDADO) -> FINALIZADO
        {
          id: 1,
          activo: true,
          plan_estudio_id: 100,
          rol: { nombre: RoleName.ESTUDIANTE },
        },
        // Est 2: activo, plan principal 100, solo 5/10 créditos -> CURSANDO en plan 100
        // También cursó en plan 101 sin completar -> sigue siendo 1 único estudiante CURSANDO en carrera 10 y fac 1
        {
          id: 2,
          activo: true,
          plan_estudio_id: 100,
          rol: { nombre: RoleName.ESTUDIANTE },
        },
        // Est 3: inactivo, sin plan_estudio_id pero con historial en plan 100 (5/10 cr) -> INACTIVO
        {
          id: 3,
          activo: false,
          plan_estudio_id: null,
          rol: { nombre: RoleName.ESTUDIANTE },
        },
        // Est 4: inactivo pero completó 10/10 créditos en plan 101 -> FINALIZADO (prevalece sobre inactivo)
        {
          id: 4,
          activo: false,
          plan_estudio_id: 101,
          rol: { nombre: RoleName.ESTUDIANTE },
        },
        // Est 5: activo, plan 200 sin historial aún -> CURSANDO en plan 200 (FAC 2)
        {
          id: 5,
          activo: true,
          plan_estudio_id: 200,
          rol: { nombre: RoleName.ESTUDIANTE },
        },
        // Usuario ADMIN no debe contarse nunca
        {
          id: 99,
          activo: true,
          plan_estudio_id: 100,
          rol: { nombre: RoleName.ADMIN },
        },
      ],
      historial: [
        // Est 1 en Plan 100: 5 (APROBADO) + 5 (CONVALIDADO) = 10 >= 10
        {
          usuario_id: 1,
          asignatura_id: 1,
          plan_estudio_id: 100,
          estado: EstadoHistorial.APROBADO,
        },
        {
          usuario_id: 1,
          asignatura_id: 2,
          plan_estudio_id: 100,
          estado: EstadoHistorial.CONVALIDADO,
        },
        // Est 2 en Plan 100 (5 cr) y Plan 101 (EN_CURSO)
        {
          usuario_id: 2,
          asignatura_id: 1,
          plan_estudio_id: 100,
          estado: EstadoHistorial.APROBADO,
        },
        {
          usuario_id: 2,
          asignatura_id: 3,
          plan_estudio_id: 101,
          estado: EstadoHistorial.EN_CURSO,
        },
        // Est 3 en Plan 100 (5 cr, inactivo)
        {
          usuario_id: 3,
          asignatura_id: 1,
          plan_estudio_id: 100,
          estado: EstadoHistorial.APROBADO,
        },
        // Est 4 en Plan 101 (10 cr, inactivo pero completó créditos)
        {
          usuario_id: 4,
          asignatura_id: 3,
          plan_estudio_id: 101,
          estado: EstadoHistorial.APROBADO,
        },
      ],
    });

    // Plan 100: Est 1 (FIN), Est 2 (CUR), Est 3 (INACT)
    expect(resumen.porPlan.get(100)).toEqual({
      inscriptos: 3,
      cursando: 1,
      finalizados: 1,
      inactivos: 1,
      alumnos_cursando: 1,
    });

    // Plan 101: Est 2 (CUR), Est 4 (FIN)
    expect(resumen.porPlan.get(101)).toEqual({
      inscriptos: 2,
      cursando: 1,
      finalizados: 1,
      inactivos: 0,
      alumnos_cursando: 1,
    });

    // Plan 200: Est 5 (CUR)
    expect(resumen.porPlan.get(200)).toEqual({
      inscriptos: 1,
      cursando: 1,
      finalizados: 0,
      inactivos: 0,
      alumnos_cursando: 1,
    });

    // Carrera 10 (estudiantes únicos: Est 1 FIN, Est 2 CUR, Est 3 INACT, Est 4 FIN)
    expect(resumen.porCarrera.get(10)).toEqual({
      inscriptos: 4,
      cursando: 1,
      finalizados: 2,
      inactivos: 1,
      alumnos_cursando: 1,
    });

    // Facultad 1 == Carrera 10
    expect(resumen.porFacultad.get(1)).toEqual({
      inscriptos: 4,
      cursando: 1,
      finalizados: 2,
      inactivos: 1,
      alumnos_cursando: 1,
    });

    // Facultad 2 == Est 5 (CUR)
    expect(resumen.porFacultad.get(2)).toEqual({
      inscriptos: 1,
      cursando: 1,
      finalizados: 0,
      inactivos: 0,
      alumnos_cursando: 1,
    });

    // Global (5 estudiantes únicos: Est 1 FIN, Est 2 CUR, Est 3 INACT, Est 4 FIN, Est 5 CUR)
    expect(resumen.global).toEqual({
      inscriptos: 5,
      cursando: 2,
      finalizados: 2,
      inactivos: 1,
      alumnos_cursando: 2,
    });

    // Invariante estricto en todos los niveles
    for (const metric of [
      ...resumen.porPlan.values(),
      ...resumen.porCarrera.values(),
      ...resumen.porFacultad.values(),
      resumen.global,
    ]) {
      expect(metric.inscriptos).toBe(
        metric.cursando + metric.finalizados + metric.inactivos,
      );
      expect(metric.alumnos_cursando).toBe(metric.cursando);
    }
  });
});
