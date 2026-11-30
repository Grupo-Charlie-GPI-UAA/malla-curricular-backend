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
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ALL_ROLES, RoleName } from '../auth/constants/roles.constant';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AsignaturasService } from './asignaturas.service';
import { CreateAsignaturaDto } from './dto/create-asignatura.dto';
import { UpdateAsignaturaDto } from './dto/update-asignatura.dto';

@ApiTags('Asignaturas')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('asignaturas')
export class AsignaturasController {
  constructor(private readonly asignaturasService: AsignaturasService) { }

  @Get()
  @Roles(...ALL_ROLES)
  @ApiOperation({ summary: 'Listar todas las asignaturas' })
  findAll() {
    return this.asignaturasService.findAll();
  }

  @Get(':id')
  @Roles(...ALL_ROLES)
  @ApiOperation({ summary: 'Obtener una asignatura por ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.asignaturasService.findOne(id);
  }

  @Post()
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Crear una nueva asignatura' })
  create(@Body() createAsignaturaDto: CreateAsignaturaDto) {
    return this.asignaturasService.create(createAsignaturaDto);
  }

  @Patch(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar parcialmente una asignatura' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateAsignaturaDto: UpdateAsignaturaDto,
  ) {
    return this.asignaturasService.update(id, updateAsignaturaDto);
  }

  @Put(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Reemplazar una asignatura' })
  replace(
    @Param('id', ParseIntPipe) id: number,
    @Body() createAsignaturaDto: CreateAsignaturaDto,
  ) {
    return this.asignaturasService.update(id, createAsignaturaDto);
  }

  @Delete(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Eliminar una asignatura' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.asignaturasService.remove(id);
  }
}
