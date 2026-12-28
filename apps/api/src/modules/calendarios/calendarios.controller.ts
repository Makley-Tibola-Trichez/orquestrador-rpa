import { Body, Controller, Delete, Get, HttpCode, Inject, Post, Put } from '@nestjs/common'
import { type CalendarioEntrada, calendarioEntradaSchema } from '@repo/models'
import { zod } from '@repo/servidor'
import { Id } from '../../comum/id'
import { CalendariosService } from './calendarios.service'

@Controller('calendarios')
export class CalendariosController {
  constructor(@Inject(CalendariosService) private readonly servico: CalendariosService) {}

  @Get()
  listar() {
    return this.servico.listar()
  }

  @Post()
  criar(@Body(zod(calendarioEntradaSchema)) dados: CalendarioEntrada) {
    return this.servico.criar(dados)
  }

  @Put(':id')
  alterar(@Id() id: string, @Body(zod(calendarioEntradaSchema)) dados: CalendarioEntrada) {
    return this.servico.alterar(id, dados)
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Id() id: string) {
    return this.servico.remover(id)
  }
}
