import { Body, Controller, Get, Inject, Patch, Post } from '@nestjs/common'
import {
  type UsuarioAlteracao,
  usuarioAlteracaoSchema,
  type UsuarioEntrada,
  usuarioEntradaSchema,
} from '@repo/models'
import { zod } from '@repo/servidor'
import { Id } from '../../comum/id'
import { Pessoa, type SessaoAtiva } from '../sessao/sessao.guard'
import { UsuariosService } from './usuarios.service'

@Controller('usuarios')
export class UsuariosController {
  constructor(@Inject(UsuariosService) private readonly servico: UsuariosService) {}

  @Get()
  listar() {
    return this.servico.listar()
  }

  @Post()
  criar(@Body(zod(usuarioEntradaSchema)) dados: UsuarioEntrada, @Pessoa() p: SessaoAtiva) {
    return this.servico.criar(dados, p)
  }

  @Patch(':id')
  alterar(
    @Id() id: string,
    @Body(zod(usuarioAlteracaoSchema)) dados: UsuarioAlteracao,
    @Pessoa() p: SessaoAtiva,
  ) {
    return this.servico.alterar(id, dados, p)
  }
}
