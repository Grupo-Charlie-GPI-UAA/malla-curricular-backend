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
import { CreatePlanEstudioDto } from './dto/create-plan-estudio.dto';
import { UpdatePlanEstudioDto } from './dto/update-plan-estudio.dto';
import { PlanesEstudioService } from './planes-estudio.service';

@ApiTags('Planes de Estudio')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireModule('estructura')
@Controller('planes-estudio')
export class PlanesEstudioController {
  constructor(private readonly planesEstudioService: PlanesEstudioService) {}

  @Get()
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR, RoleName.SECRETARIA)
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
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR, RoleName.SECRETARIA)
  @ApiOperation({ summary: 'Obtener un plan de estudios por ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.planesEstudioService.findOne(id);
  }

  @Post()
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Crear un nuevo plan de estudios' })
  create(@Body() createPlanEstudioDto: CreatePlanEstudioDto) {
    return this.planesEstudioService.create(createPlanEstudioDto);
  }

  @Patch(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar parcialmente un plan de estudios' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updatePlanEstudioDto: UpdatePlanEstudioDto,
  ) {
    return this.planesEstudioService.update(id, updatePlanEstudioDto);
  }

  @Put(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar un plan de estudios' })
  replace(
    @Param('id', ParseIntPipe) id: number,
    @Body() updatePlanEstudioDto: UpdatePlanEstudioDto,
  ) {
    return this.planesEstudioService.update(id, updatePlanEstudioDto);
  }

  @Delete(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Eliminar un plan de estudios' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.planesEstudioService.remove(id);
  }
}
