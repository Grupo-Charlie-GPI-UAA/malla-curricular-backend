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
import { CreatePlanEstudioDto } from './dto/create-plan-estudio.dto';
import { UpdatePlanEstudioDto } from './dto/update-plan-estudio.dto';
import { PlanesEstudioService } from './planes-estudio.service';

@ApiTags('Planes de Estudio')
@ApiBearerAuth()
@Controller('planes-estudio')
export class PlanesEstudioController {
  constructor(private readonly planesEstudioService: PlanesEstudioService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar todos los planes de estudio (filtro opcional por carreraId)',
  })
  @ApiQuery({
    name: 'carreraId',
    required: false,
    type: Number,
    description: 'Filtrar planes de estudio por ID de carrera',
  })
  findAll(
    @Query('carreraId', new ParseIntPipe({ optional: true }))
    carreraId?: number,
  ) {
    return this.planesEstudioService.findAll(carreraId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener un plan de estudios por ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.planesEstudioService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Crear un nuevo plan de estudios' })
  create(@Body() createPlanEstudioDto: CreatePlanEstudioDto) {
    return this.planesEstudioService.create(createPlanEstudioDto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar parcialmente un plan de estudios' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updatePlanEstudioDto: UpdatePlanEstudioDto,
  ) {
    return this.planesEstudioService.update(id, updatePlanEstudioDto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Actualizar un plan de estudios' })
  replace(
    @Param('id', ParseIntPipe) id: number,
    @Body() updatePlanEstudioDto: UpdatePlanEstudioDto,
  ) {
    return this.planesEstudioService.update(id, updatePlanEstudioDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar un plan de estudios' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.planesEstudioService.remove(id);
  }
}
