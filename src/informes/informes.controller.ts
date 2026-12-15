import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ALL_ROLES, RoleName } from '../auth/constants/roles.constant';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import { InformesService } from './informes.service';

@ApiTags('Informes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireModule('informes')
@Controller('informes')
export class InformesController {
  constructor(private readonly informesService: InformesService) {}

  @Get('estudiantes')
  @RequireModule('informes', 'malla_dinamica')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR, RoleName.SECRETARIA)
  @ApiOperation({
    summary:
      'Listar directorio liviano de estudiantes activos para selección en Informes y Malla Dinámica',
  })
  getEstudiantes(@Request() req: { user: Usuario }) {
    return this.informesService.getEstudiantes(req.user);
  }

  @Get('malla/:planEstudioId')
  @Roles(...ALL_ROLES)
  @ApiOperation({
    summary:
      'Generar reporte estructurado de la malla curricular de un plan de estudios agrupado por semestre',
  })
  @ApiParam({
    name: 'planEstudioId',
    type: Number,
    description: 'ID del plan de estudios',
  })
  getInformeMalla(@Param('planEstudioId', ParseIntPipe) planEstudioId: number) {
    return this.informesService.getInformeMalla(planEstudioId);
  }

  @Get('avance-estudiante')
  @Roles(
    RoleName.ADMIN,
    RoleName.COORDINADOR,
    RoleName.SECRETARIA,
    RoleName.ESTUDIANTE,
  )
  @ApiOperation({
    summary:
      'Generar reporte de avance curricular del estudiante con indicadores KPI y detalle por semestre',
  })
  @ApiQuery({
    name: 'planEstudioId',
    required: true,
    type: Number,
    description: 'ID del plan de estudios',
  })
  @ApiQuery({
    name: 'usuarioId',
    required: false,
    type: Number,
    description:
      'ID del estudiante (si el usuario autenticado es ESTUDIANTE se fuerza a su propio ID)',
  })
  getAvanceEstudiante(
    @Query('planEstudioId', ParseIntPipe) planEstudioId: number,
    @Request() req: { user: Usuario },
    @Query('usuarioId', new ParseIntPipe({ optional: true }))
    usuarioId?: number,
  ) {
    return this.informesService.getAvanceEstudiante(
      planEstudioId,
      usuarioId,
      req.user,
    );
  }

  @Get('resumen-oferta')
  @Roles(
    RoleName.ADMIN,
    RoleName.COORDINADOR,
    RoleName.SECRETARIA,
    RoleName.DOCENTE,
  )
  @ApiOperation({
    summary:
      'Generar resumen estadístico de oferta académica por facultad (carreras, planes vigentes, asignaturas y correlativas)',
  })
  getResumenOferta() {
    return this.informesService.getResumenOferta();
  }
}
