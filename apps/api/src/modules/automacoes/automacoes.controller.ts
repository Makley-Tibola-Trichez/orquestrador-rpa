import { Body, Controller, Delete, Get, HttpCode, Inject, Post, Put } from '@nestjs/common'
import { type AutomacaoEntrada, automacaoEntradaSchema, executarSchema, idSchema } from '@repo/models'
import { zod } from '@repo/servidor'
import { z } from 'zod'
import { Id } from '../../comum/id'
import { Pessoa, type SessaoAtiva } from '../sessao/sessao.guard'
import { AutomacoesService } from './automacoes.service'

const vinculosSchema = z.object({ segredoIds: z.array(idSchema).max(200) })

@Controller('automacoes')
export class AutomacoesController {
  constructor(@Inject(AutomacoesService) private readonly servico: AutomacoesService) {}

  @Get()
  listar() {
    return this.servico.listar()
  }

  @Get(':id')
  obter(@Id() id: string) {
    return this.servico.obter(id)
  }

  @Post()
  criar(@Body(zod(automacaoEntradaSchema)) dados: AutomacaoEntrada, @Pessoa() p: SessaoAtiva) {
    return this.servico.criar(dados, p.email)
  }

  @Put(':id')
  alterar(
    @Id() id: string,
    @Body(zod(automacaoEntradaSchema)) dados: AutomacaoEntrada,
    @Pessoa() p: SessaoAtiva,
  ) {
    return this.servico.alterar(id, dados, p.email)
  }

  @Post(':id/executar')
  executar(
    @Id() id: string,
    @Body(zod(executarSchema)) { parametros }: z.infer<typeof executarSchema>,
    @Pessoa() p: SessaoAtiva,
  ) {
    return this.servico.executar(id, parametros, p.email)
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Id() id: string) {
    return this.servico.remover(id)
  }

  @Get(':id/segredos')
  segredos(@Id() id: string) {
    return this.servico.listarSegredos(id)
  }

  @Put(':id/segredos')
  @HttpCode(204)
  vincular(
    @Id() id: string,
    @Body(zod(vinculosSchema)) { segredoIds }: z.infer<typeof vinculosSchema>,
    @Pessoa() p: SessaoAtiva,
  ) {
    return this.servico.vincularSegredos(id, segredoIds, p.email)
  }
}
