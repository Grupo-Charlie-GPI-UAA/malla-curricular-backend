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
import { CorrelativasService } from './correlativas.service';
import { CreateCorrelativaDto } from './dto/create-correlativa.dto';
import { UpdateCorrelativaDto } from './dto/update-correlativa.dto';

@ApiTags('Correlativas Directas (Matriz de Prerrequisitos)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireModule('prerrequisitos')
@Controller('correlativas')
export class CorrelativasController {
  constructor(private readonly correlativasService: CorrelativasService) {}

  @Get()
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR, RoleName.DOCENTE)
  @ApiOperation({
    summary:
      'Listar correlativas ordenadas por semestre (filtros opcionales por plan o por materia)',
  })
  @ApiQuery({
    name: 'planEstudioId',
    required: false,
    type: Number,
    description: 'Filtrar por ID de plan de estudios',
  })
  @ApiQuery({
    name: 'planAsignaturaId',
    required: false,
    type: Number,
    description: 'Filtrar por la materia (plan-asignatura) que exige',
  })
  findAll(
    @Query('planEstudioId', new ParseIntPipe({ optional: true }))
    planEstudioId?: number,
    @Query('planAsignaturaId', new ParseIntPipe({ optional: true }))
    planAsignaturaId?: number,
  ) {
    return this.correlativasService.findAll(planEstudioId, planAsignaturaId);
  }

  @Get(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR, RoleName.DOCENTE)
  @ApiOperation({ summary: 'Obtener una correlativa por ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.correlativasService.findOne(id);
  }

  @Post()
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Registrar una correlativa directa' })
  create(@Body() createCorrelativaDto: CreateCorrelativaDto) {
    return this.correlativasService.create(createCorrelativaDto);
  }

  @Patch(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar parcialmente una correlativa' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCorrelativaDto: UpdateCorrelativaDto,
  ) {
    return this.correlativasService.update(id, updateCorrelativaDto);
  }

  @Put(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Reemplazar una correlativa (DTO completo)' })
  replace(
    @Param('id', ParseIntPipe) id: number,
    @Body() createCorrelativaDto: CreateCorrelativaDto,
  ) {
    return this.correlativasService.update(id, createCorrelativaDto);
  }

  @Delete(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Eliminar una correlativa' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.correlativasService.remove(id);
  }
}
