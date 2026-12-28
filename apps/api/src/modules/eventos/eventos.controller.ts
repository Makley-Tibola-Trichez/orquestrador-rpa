import { Controller, Get, Inject, Query } from '@nestjs/common'
import { paginacaoSchema } from '@repo/models'
import { zod } from '@repo/servidor'
import type { z } from 'zod'
import { EventosService } from './eventos.service'

@Controller('eventos')
export class EventosController {
  constructor(@Inject(EventosService) private readonly servico: EventosService) {}

  @Get()
  listar(@Query(zod(paginacaoSchema)) { pagina, porPagina }: z.infer<typeof paginacaoSchema>) {
    return this.servico.listar(pagina, porPagina)
  }
}
