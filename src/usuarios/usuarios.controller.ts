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
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleName } from '../auth/constants/roles.constant';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreateUsuarioDto } from './dto/create-usuario.dto';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';
import type { Usuario } from './entities/usuario.entity';
import { UsuariosService } from './usuarios.service';

@ApiTags('Usuarios')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireModule('usuarios')
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Get()
  @Roles(RoleName.ADMIN, RoleName.SECRETARIA)
  @ApiOperation({ summary: 'Listar todos los usuarios (sin password_hash)' })
  findAll() {
    return this.usuariosService.findAll();
  }

  @Get(':id')
  @Roles(RoleName.ADMIN, RoleName.SECRETARIA)
  @ApiOperation({ summary: 'Obtener un usuario por ID (sin password_hash)' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usuariosService.findOne(id);
  }

  @Post()
  @Roles(RoleName.ADMIN, RoleName.SECRETARIA)
  @ApiOperation({ summary: 'Crear un nuevo usuario' })
  create(
    @Body() createUsuarioDto: CreateUsuarioDto,
    @Request() req: { user: Usuario },
  ) {
    return this.usuariosService.create(createUsuarioDto, req.user);
  }

  @Patch(':id')
  @Roles(RoleName.ADMIN, RoleName.SECRETARIA)
  @ApiOperation({ summary: 'Actualizar parcialmente un usuario' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUsuarioDto: UpdateUsuarioDto,
    @Request() req: { user: Usuario },
  ) {
    return this.usuariosService.update(id, updateUsuarioDto, req.user);
  }

  @Put(':id')
  @Roles(RoleName.ADMIN, RoleName.SECRETARIA)
  @ApiOperation({ summary: 'Actualizar un usuario' })
  replace(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUsuarioDto: UpdateUsuarioDto,
    @Request() req: { user: Usuario },
  ) {
    return this.usuariosService.update(id, updateUsuarioDto, req.user);
  }

  @Delete(':id')
  @Roles(RoleName.ADMIN)
  @ApiOperation({ summary: 'Eliminar un usuario' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: Usuario },
  ) {
    return this.usuariosService.remove(id, req.user);
  }
}
