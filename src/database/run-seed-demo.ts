import * as fs from 'fs';
import * as path from 'path';
import { DataSource } from 'typeorm';
import { Asignatura } from '../asignaturas/entities/asignatura.entity';
import { Carrera } from '../carreras/entities/carrera.entity';
import { Facultad } from '../facultades/entities/facultad.entity';
import { HistorialAcademico } from '../historial-academico/entities/historial-academico.entity';
import { PlanAsignatura } from '../plan-asignaturas/entities/plan-asignatura.entity';
import { PlanEstudio } from '../planes-estudio/entities/plan-estudio.entity';
import { Correlativa } from '../prerrequisitos/entities/correlativa.entity';
import { RequisitoCreditos } from '../prerrequisitos/entities/requisito-creditos.entity';
import { Rol } from '../roles/entities/rol.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { seedCohorteEstudiantes } from './seed-cohorte-estudiantes';

function loadEnvIfNeeded(): void {
  if (
    process.env.DATABASE_URL ||
    (process.env.DB_HOST && process.env.DB_NAME)
  ) {
    return;
  }

  const envPath = path.join(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) {
    return;
  }

  const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    const value = line
      .slice(eqIndex + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

async function runSeedDemo(): Promise<void> {
  loadEnvIfNeeded();

  const databaseUrl = process.env.DATABASE_URL?.trim();
  const synchronize = process.env.DB_SYNCHRONIZE !== 'false';

  const dataSource = new DataSource({
    type: 'postgres',
    ...(databaseUrl
      ? {
          url: databaseUrl,
          ssl: { rejectUnauthorized: false },
        }
      : {
          host: process.env.DB_HOST ?? 'localhost',
          port: Number(process.env.DB_PORT ?? '5432'),
          username: process.env.DB_USERNAME ?? 'postgres',
          password: process.env.DB_PASSWORD ?? '',
          database: process.env.DB_NAME ?? 'malla_curricular_uaa',
        }),
    entities: [
      Rol,
      Usuario,
      Facultad,
      Carrera,
      PlanEstudio,
      Asignatura,
      PlanAsignatura,
      Correlativa,
      RequisitoCreditos,
      HistorialAcademico,
    ],
    synchronize,
  });

  await dataSource.initialize();

  try {
    const summary = await seedCohorteEstudiantes(dataSource, console);
    console.log('\n=== RESUMEN SEED COHORTE ESTUDIANTES ===');
    console.log(summary);
  } finally {
    await dataSource.destroy();
  }
}

runSeedDemo().catch((error) => {
  console.error('Error ejecutando seed:demo:', error);
  process.exit(1);
});
