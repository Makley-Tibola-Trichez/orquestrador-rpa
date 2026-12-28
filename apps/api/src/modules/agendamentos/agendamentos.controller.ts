import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common'
import {
  type AgendamentoEntrada,
  agendamentoEntradaSchema,
  executarSchema,
  pularDiaSchema,
} from '@repo/models'
import { zod } from '@repo/servidor'
import { z } from 'zod'
import { Id } from '../../comum/id'
import { Pessoa, type SessaoAtiva } from '../sessao/sessao.guard'
import { AgendamentosService } from './agendamentos.service'

const ativoSchema = z.object({ ativo: z.boolean() })

@Controller('agendamentos')
export class AgendamentosController {
  constructor(@Inject(AgendamentosService) private readonly servico: AgendamentosService) {}

  @Get()
  listar() {
    return this.servico.listar()
  }

  @Post()
  criar(@Body(zod(agendamentoEntradaSchema)) dados: AgendamentoEntrada) {
    return this.servico.criar(dados)
  }

  @Put(':id')
  alterar(@Id() id: string, @Body(zod(agendamentoEntradaSchema)) dados: AgendamentoEntrada) {
    return this.servico.alterar(id, dados)
  }

  @Put(':id/ativo')
  alternar(@Id() id: string, @Body(zod(ativoSchema)) { ativo }: z.infer<typeof ativoSchema>) {
    return this.servico.alternar(id, ativo)
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Id() id: string) {
    return this.servico.remover(id)
  }

  @Post(':id/executar')
  executar(
    @Id() id: string,
    @Body(zod(executarSchema)) { parametros }: z.infer<typeof executarSchema>,
    @Pessoa() p: SessaoAtiva,
  ) {
    return this.servico.executar(id, parametros, p.email)
  }

  @Get(':id/previa')
  previaDoSalvo(@Id() id: string) {
    return this.servico.preverSalvo(id)
  }

  @Post('previa')
  @HttpCode(200)
  previa(@Body(zod(agendamentoEntradaSchema)) dados: AgendamentoEntrada) {
    return this.servico.preverRascunho(dados)
  }

  @Post(':id/dias-pulados')
  @HttpCode(204)
  pular(
    @Id() id: string,
    @Body(zod(pularDiaSchema)) { dia, motivo }: z.infer<typeof pularDiaSchema>,
    @Pessoa() p: SessaoAtiva,
  ) {
    return this.servico.pularDia(id, dia, motivo, p.email)
  }

  @Delete(':id/dias-pulados/:dia')
  @HttpCode(204)
  voltarDia(@Id() id: string, @Param('dia', zod(z.iso.date())) dia: string) {
    return this.servico.voltarDia(id, dia)
  }
}
