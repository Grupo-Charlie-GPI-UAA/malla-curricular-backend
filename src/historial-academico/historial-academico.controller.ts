import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ALL_ROLES, RoleName } from '../auth/constants/roles.constant';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { HistorialAcademicoService } from './historial-academico.service';
import { CreateHistorialAcademicoDto } from './dto/create-historial-academico.dto';
import { UpdateHistorialAcademicoDto } from './dto/update-historial-academico.dto';
import { EstadoHistorial } from './entities/historial-academico.entity';

@ApiTags('Historial Académico')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('historial-academico')
export class HistorialAcademicoController {
  constructor(private readonly service: HistorialAcademicoService) { }

  @Post()
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Crear un registro de historial académico' })
  create(@Body() dto: CreateHistorialAcademicoDto) {
    return this.service.create(dto);
  }

  @Post('importar')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Importar historial académico desde un archivo JSON' })
  @UseInterceptors(FileInterceptor('archivo'))
  importar(@UploadedFile() archivo: { buffer: Buffer }) {
    if (!archivo) throw new BadRequestException('Falta el archivo (campo "archivo")');
    let filas: any;
    try {
      filas = JSON.parse(archivo.buffer.toString('utf-8'));
    } catch {
      throw new BadRequestException('El archivo no es un JSON válido');
    }
    return this.service.importar(filas);
  }

  @Get()
  @Roles(...ALL_ROLES)
  @ApiOperation({ summary: 'Listar el historial académico (filtros: usuario_id, periodo, estado)' })
  findAll(
    @Query('usuario_id') usuario_id?: string,
    @Query('periodo') periodo?: string,
    @Query('estado') estado?: EstadoHistorial,
  ) {
    return this.service.findAll(usuario_id ? +usuario_id : undefined, periodo, estado);
  }

  @Get(':id')
  @Roles(...ALL_ROLES)
  @ApiOperation({ summary: 'Obtener un registro de historial por ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar parcialmente un registro de historial' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateHistorialAcademicoDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Eliminar un registro de historial' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}