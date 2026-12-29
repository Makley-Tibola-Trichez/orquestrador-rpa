import { Body, Controller, Delete, Get, HttpCode, Inject, Post, Put } from '@nestjs/common'
import { type IntegracaoEntrada, integracaoEntradaSchema } from '@repo/models'
import { zod } from '@repo/servidor'
import { Id } from '../../comum/id'
import { Pessoa, type SessaoAtiva } from '../sessao/sessao.guard'
import { IntegracoesService } from './integracoes.service'

@Controller('integracoes')
export class IntegracoesController {
  constructor(@Inject(IntegracoesService) private readonly servico: IntegracoesService) {}

  @Get()
  listar() {
    return this.servico.listar()
  }

  @Post()
  criar(@Body(zod(integracaoEntradaSchema)) dados: IntegracaoEntrada, @Pessoa() p: SessaoAtiva) {
    return this.servico.criar(dados, p.email)
  }

  @Put(':id')
  alterar(
    @Id() id: string,
    @Body(zod(integracaoEntradaSchema)) dados: IntegracaoEntrada,
    @Pessoa() p: SessaoAtiva,
  ) {
    return this.servico.alterar(id, dados, p.email)
  }

  @Post(':id/segredo')
  trocarSegredo(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    return this.servico.trocarSegredo(id, p.email)
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    return this.servico.remover(id, p.email)
  }
}
