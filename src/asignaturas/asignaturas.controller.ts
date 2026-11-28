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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AsignaturasService } from './asignaturas.service';
import { CreateAsignaturaDto } from './dto/create-asignatura.dto';
import { UpdateAsignaturaDto } from './dto/update-asignatura.dto';

@ApiTags('Asignaturas')
@ApiBearerAuth()
@Controller('asignaturas')
export class AsignaturasController {
  constructor(private readonly asignaturasService: AsignaturasService) {}

  @Get()
  @ApiOperation({ summary: 'Listar todas las asignaturas' })
  findAll() {
    return this.asignaturasService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener una asignatura por ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.asignaturasService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Crear una nueva asignatura' })
  create(@Body() createAsignaturaDto: CreateAsignaturaDto) {
    return this.asignaturasService.create(createAsignaturaDto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar parcialmente una asignatura' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateAsignaturaDto: UpdateAsignaturaDto,
  ) {
    return this.asignaturasService.update(id, updateAsignaturaDto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Actualizar una asignatura' })
  replace(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateAsignaturaDto: UpdateAsignaturaDto,
  ) {
    return this.asignaturasService.update(id, updateAsignaturaDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar una asignatura' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.asignaturasService.remove(id);
  }
}
