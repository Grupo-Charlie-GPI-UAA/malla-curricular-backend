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
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CreatePlanAsignaturaDto } from './dto/create-plan-asignatura.dto';
import { UpdatePlanAsignaturaDto } from './dto/update-plan-asignatura.dto';
import { PlanAsignaturasService } from './plan-asignaturas.service';

@ApiTags('Plan Asignaturas (Estructura Semestral)')
@ApiBearerAuth()
@Controller('plan-asignaturas')
export class PlanAsignaturasController {
  constructor(
    private readonly planAsignaturasService: PlanAsignaturasService,
  ) {}

  @Get()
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
  @ApiOperation({ summary: 'Obtener un registro plan-asignatura por ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.planAsignaturasService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Agregar una asignatura o slot optativo a un plan' })
  create(@Body() createPlanAsignaturaDto: CreatePlanAsignaturaDto) {
    return this.planAsignaturasService.create(createPlanAsignaturaDto);
  }

  @Patch(':id')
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
  @ApiOperation({ summary: 'Actualizar un registro plan-asignatura' })
  replace(
    @Param('id', ParseIntPipe) id: number,
    @Body() updatePlanAsignaturaDto: UpdatePlanAsignaturaDto,
  ) {
    return this.planAsignaturasService.update(id, updatePlanAsignaturaDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar un registro plan-asignatura' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.planAsignaturasService.remove(id);
  }
}
