import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { ServeStaticModule } from '@nestjs/serve-static';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AsignaturasModule } from './asignaturas/asignaturas.module';
import { AuthModule } from './auth/auth.module';
import { CarrerasModule } from './carreras/carreras.module';
import { DatabaseModule } from './database/database.module';
import { FacultadesModule } from './facultades/facultades.module';
import { PlanAsignaturasModule } from './plan-asignaturas/plan-asignaturas.module';
import { PlanesEstudioModule } from './planes-estudio/planes-estudio.module';
import { PrerrequisitosModule } from './prerrequisitos/prerrequisitos.module';
import { RolesModule } from './roles/roles.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { HistorialAcademicoModule } from './historial-academico/historial-academico.module';
import { InformesModule } from './informes/informes.module';
import { MallaDinamicaModule } from './malla-dinamica/malla-dinamica.module';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'public'),
      exclude: /^\/api(\/|$)/,
    }),
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'malla-curricular-backend',
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const databaseUrl = configService.get<string>('DATABASE_URL')?.trim();
        const synchronize =
          configService.get<string>('DB_SYNCHRONIZE') !== 'false';

        if (databaseUrl) {
          return {
            type: 'postgres' as const,
            url: databaseUrl,
            ssl: { rejectUnauthorized: false },
            synchronize,
            autoLoadEntities: true,
            retryAttempts: 2,
            retryDelay: 1000,
          };
        }

        return {
          type: 'postgres' as const,
          host: configService.get<string>('DB_HOST', 'localhost'),
          port: Number(configService.get<string>('DB_PORT', '5432')),
          username: configService.getOrThrow<string>('DB_USERNAME'),
          password: configService.getOrThrow<string>('DB_PASSWORD'),
          database: configService.getOrThrow<string>('DB_NAME'),
          synchronize,
          autoLoadEntities: true,
          retryAttempts: 2,
          retryDelay: 1000,
        };
      },
    }),
    RolesModule,
    UsuariosModule,
    AuthModule,
    FacultadesModule,
    CarrerasModule,
    PlanesEstudioModule,
    AsignaturasModule,
    PlanAsignaturasModule,
    PrerrequisitosModule,
    DatabaseModule,
    HistorialAcademicoModule,
    MallaDinamicaModule,
    InformesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
