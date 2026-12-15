import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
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
import {
  AllowCatalogRead,
  RequireModule,
} from '../auth/decorators/require-module.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import { SimularMallaDto } from './dto/simular-malla.dto';
import { MallaDinamicaService } from './malla-dinamica.service';

@ApiTags('Malla Curricular Dinámica')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireModule('malla_dinamica')
@Controller('malla-dinamica')
export class MallaDinamicaController {
  constructor(private readonly mallaDinamicaService: MallaDinamicaService) {}

  @Get('mis-planes')
  @AllowCatalogRead()
  @Roles(...ALL_ROLES)
  @ApiOperation({
    summary:
      'Listar los planes de estudio asociados al usuario autenticado (plan principal + planes con historial académico)',
  })
  getMisPlanes(@Request() req: { user: Usuario }) {
    return this.mallaDinamicaService.getMisPlanes(req.user);
  }

  @Get('plan/:planEstudioId')
  @Roles(...ALL_ROLES)
  @ApiOperation({
    summary:
      'Obtener la malla curricular dinámica de un plan con estados de habilitación/bloqueo por estudiante',
  })
  @ApiParam({
    name: 'planEstudioId',
    type: Number,
    description: 'ID del plan de estudios',
  })
  @ApiQuery({
    name: 'usuarioId',
    required: false,
    type: Number,
    description:
      'ID del estudiante a evaluar (ESTUDIANTE fuerza su propio ID; DOCENTE recibe estado base sin historial personal)',
  })
  getMallaPlan(
    @Param('planEstudioId', ParseIntPipe) planEstudioId: number,
    @Request() req: { user: Usuario },
    @Query('usuarioId', new ParseIntPipe({ optional: true }))
    usuarioId?: number,
  ) {
    return this.mallaDinamicaService.getMallaPlan(
      planEstudioId,
      usuarioId,
      req.user,
    );
  }

  @Post('simular')
  @HttpCode(HttpStatus.OK)
  @Roles(
    RoleName.ADMIN,
    RoleName.COORDINADOR,
    RoleName.DOCENTE,
    RoleName.ESTUDIANTE,
  )
  @ApiOperation({
    summary:
      'Simular en memoria el avance y desbloqueo de materias sin alterar el historial académico',
  })
  simular(@Body() dto: SimularMallaDto) {
    return this.mallaDinamicaService.simular(dto);
  }
}
