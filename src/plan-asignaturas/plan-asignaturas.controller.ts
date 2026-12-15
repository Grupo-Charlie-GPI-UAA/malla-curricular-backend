import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { RoleName } from '../auth/constants/roles.constant';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreatePlanAsignaturaDto } from './dto/create-plan-asignatura.dto';
import { UpdatePlanAsignaturaDto } from './dto/update-plan-asignatura.dto';
import { PlanAsignaturasService } from './plan-asignaturas.service';

@ApiTags('Plan Asignaturas (Estructura Semestral)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireModule('asignaturas')
@Controller('plan-asignaturas')
export class PlanAsignaturasController {
  constructor(
    private readonly planAsignaturasService: PlanAsignaturasService,
  ) {}

  @Get()
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR, RoleName.DOCENTE)
  @ApiOperation({
    summary:
      'Listar estructura semestral ordenada por numero_semestre y orden (filtro opcional por planEstudioId)',
  })
  @ApiQuery({
    name: 'planEstudioId',
    required: false,
    type: Number,
    description: 'Filtrar asignaturas de malla por ID de plan de estudios',
  })
  findAll(
    @Query('planEstudioId', new ParseIntPipe({ optional: true }))
    planEstudioId?: number,
  ) {
    return this.planAsignaturasService.findAll(planEstudioId);
  }

  @Get(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR, RoleName.DOCENTE)
  @ApiOperation({ summary: 'Obtener un registro plan-asignatura por ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.planAsignaturasService.findOne(id);
  }

  @Post()
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Agregar una asignatura o slot optativo a un plan' })
  create(@Body() createPlanAsignaturaDto: CreatePlanAsignaturaDto) {
    return this.planAsignaturasService.create(createPlanAsignaturaDto);
  }

  @Patch(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({
    summary: 'Actualizar parcialmente un registro plan-asignatura',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updatePlanAsignaturaDto: UpdatePlanAsignaturaDto,
  ) {
    return this.planAsignaturasService.update(id, updatePlanAsignaturaDto);
  }

  @Put(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar un registro plan-asignatura' })
  replace(
    @Param('id', ParseIntPipe) id: number,
    @Body() updatePlanAsignaturaDto: UpdatePlanAsignaturaDto,
  ) {
    return this.planAsignaturasService.update(id, updatePlanAsignaturaDto);
  }

  @Delete(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Eliminar un registro plan-asignatura' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.planAsignaturasService.remove(id);
  }
}
