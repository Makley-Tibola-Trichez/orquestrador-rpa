import { Body, Controller, Delete, Get, HttpCode, Inject, Post, Put } from '@nestjs/common'
import { type ProcessoEntrada, processoEntradaSchema } from '@repo/models'
import { zod } from '@repo/servidor'
import { Id } from '../../comum/id'
import { ProcessosService } from './processos.service'

@Controller('processos')
export class ProcessosController {
  constructor(@Inject(ProcessosService) private readonly servico: ProcessosService) {}

  @Get()
  listar() {
    return this.servico.listar()
  }

  @Post()
  criar(@Body(zod(processoEntradaSchema)) dados: ProcessoEntrada) {
    return this.servico.criar(dados)
  }

  @Put(':id')
  alterar(@Id() id: string, @Body(zod(processoEntradaSchema)) dados: ProcessoEntrada) {
    return this.servico.alterar(id, dados)
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Id() id: string) {
    return this.servico.remover(id)
  }
}
