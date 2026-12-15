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
import { RoleName } from '../auth/constants/roles.constant';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreateFacultadDto } from './dto/create-facultad.dto';
import { UpdateFacultadDto } from './dto/update-facultad.dto';
import { FacultadesService } from './facultades.service';

@ApiTags('Facultades')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireModule('estructura')
@Controller('facultades')
export class FacultadesController {
  constructor(private readonly facultadesService: FacultadesService) {}

  @Get()
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR, RoleName.SECRETARIA)
  @ApiOperation({ summary: 'Listar todas las facultades' })
  findAll() {
    return this.facultadesService.findAll();
  }

  @Get(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR, RoleName.SECRETARIA)
  @ApiOperation({ summary: 'Obtener una facultad por ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.facultadesService.findOne(id);
  }

  @Post()
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Crear una nueva facultad' })
  create(@Body() createFacultadDto: CreateFacultadDto) {
    return this.facultadesService.create(createFacultadDto);
  }

  @Patch(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar parcialmente una facultad' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateFacultadDto: UpdateFacultadDto,
  ) {
    return this.facultadesService.update(id, updateFacultadDto);
  }

  @Put(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar una facultad' })
  replace(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateFacultadDto: UpdateFacultadDto,
  ) {
    return this.facultadesService.update(id, updateFacultadDto);
  }

  @Delete(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Eliminar una facultad' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.facultadesService.remove(id);
  }
}
