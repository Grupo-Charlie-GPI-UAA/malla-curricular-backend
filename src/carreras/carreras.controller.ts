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
import { CarrerasService } from './carreras.service';
import { CreateCarreraDto } from './dto/create-carrera.dto';
import { UpdateCarreraDto } from './dto/update-carrera.dto';

@ApiTags('Carreras')
@ApiBearerAuth()
@Controller('carreras')
export class CarrerasController {
  constructor(private readonly carrerasService: CarrerasService) {}

  @Get()
  @ApiOperation({ summary: 'Listar todas las carreras (filtro opcional por facultadId)' })
  @ApiQuery({
    name: 'facultadId',
    required: false,
    type: Number,
    description: 'Filtrar carreras por ID de facultad',
  })
  findAll(
    @Query('facultadId', new ParseIntPipe({ optional: true }))
    facultadId?: number,
  ) {
    return this.carrerasService.findAll(facultadId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener una carrera por ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.carrerasService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Crear una nueva carrera' })
  create(@Body() createCarreraDto: CreateCarreraDto) {
    return this.carrerasService.create(createCarreraDto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar parcialmente una carrera' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCarreraDto: UpdateCarreraDto,
  ) {
    return this.carrerasService.update(id, updateCarreraDto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Actualizar una carrera' })
  replace(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCarreraDto: UpdateCarreraDto,
  ) {
    return this.carrerasService.update(id, updateCarreraDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar una carrera' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.carrerasService.remove(id);
  }
}
