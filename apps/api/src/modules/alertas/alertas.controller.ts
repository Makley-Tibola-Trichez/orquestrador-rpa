import { Body, Controller, Delete, Get, HttpCode, Inject, Post, Put } from '@nestjs/common'
import { type AlertaEntrada, alertaEntradaSchema } from '@repo/models'
import { zod } from '@repo/servidor'
import { Id } from '../../comum/id'
import { AlertasService } from './alertas.service'

@Controller('alertas')
export class AlertasController {
  constructor(@Inject(AlertasService) private readonly servico: AlertasService) {}

  @Get()
  listar() {
    return this.servico.listar()
  }

  @Post()
  @HttpCode(204)
  criar(@Body(zod(alertaEntradaSchema)) dados: AlertaEntrada) {
    return this.servico.criar(dados)
  }

  @Put(':id')
  @HttpCode(204)
  alterar(@Id() id: string, @Body(zod(alertaEntradaSchema)) dados: AlertaEntrada) {
    return this.servico.alterar(id, dados)
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Id() id: string) {
    return this.servico.remover(id)
  }
}
