import {
  BadRequestException, Body, Controller, Delete, Get, Param, ParseIntPipe,
  Patch, Post, Query, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { HistorialAcademicoService } from './historial-academico.service';
import { CreateHistorialAcademicoDto } from './dto/create-historial-academico.dto';
import { UpdateHistorialAcademicoDto } from './dto/update-historial-academico.dto';
import { EstadoHistorial } from './entities/historial-academico.entity';

@Controller('historial-academico')
export class HistorialAcademicoController {
  constructor(private readonly service: HistorialAcademicoService) { }

  @Post('importar')
  @UseInterceptors(FileInterceptor('archivo'))
  importar(@UploadedFile() archivo: Express.Multer.File) {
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
  findAll(
    @Query('usuario_id') usuario_id?: string,
    @Query('periodo') periodo?: string,
    @Query('estado') estado?: EstadoHistorial,
  ) {
    return this.service.findAll(usuario_id ? +usuario_id : undefined, periodo, estado);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateHistorialAcademicoDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}