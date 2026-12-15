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
import { CreateRequisitoCreditosDto } from './dto/create-requisito-creditos.dto';
import { UpdateRequisitoCreditosDto } from './dto/update-requisito-creditos.dto';
import { RequisitosCreditosService } from './requisitos-creditos.service';

@ApiTags('Créditos Mínimos (Matriz de Prerrequisitos)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireModule('prerrequisitos')
@Controller('requisitos-creditos')
export class RequisitosCreditosController {
  constructor(
    private readonly requisitosCreditosService: RequisitosCreditosService,
  ) {}

  @Get()
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR, RoleName.DOCENTE)
  @ApiOperation({
    summary:
      'Listar condiciones de créditos mínimos ordenadas por semestre (filtro opcional por plan)',
  })
  @ApiQuery({
    name: 'planEstudioId',
    required: false,
    type: Number,
    description: 'Filtrar por ID de plan de estudios',
  })
  findAll(
    @Query('planEstudioId', new ParseIntPipe({ optional: true }))
    planEstudioId?: number,
  ) {
    return this.requisitosCreditosService.findAll(planEstudioId);
  }

  @Get(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR, RoleName.DOCENTE)
  @ApiOperation({ summary: 'Obtener una condición de créditos mínimos por ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.requisitosCreditosService.findOne(id);
  }

  @Post()
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Registrar una condición de créditos mínimos' })
  create(@Body() createRequisitoCreditosDto: CreateRequisitoCreditosDto) {
    return this.requisitosCreditosService.create(createRequisitoCreditosDto);
  }

  @Patch(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({
    summary: 'Actualizar parcialmente una condición de créditos mínimos',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateRequisitoCreditosDto: UpdateRequisitoCreditosDto,
  ) {
    return this.requisitosCreditosService.update(
      id,
      updateRequisitoCreditosDto,
    );
  }

  @Put(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({
    summary: 'Reemplazar una condición de créditos mínimos (DTO completo)',
  })
  replace(
    @Param('id', ParseIntPipe) id: number,
    @Body() createRequisitoCreditosDto: CreateRequisitoCreditosDto,
  ) {
    return this.requisitosCreditosService.update(
      id,
      createRequisitoCreditosDto,
    );
  }

  @Delete(':id')
  @Roles(RoleName.ADMIN, RoleName.COORDINADOR)
  @ApiOperation({ summary: 'Eliminar una condición de créditos mínimos' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.requisitosCreditosService.remove(id);
  }
}
