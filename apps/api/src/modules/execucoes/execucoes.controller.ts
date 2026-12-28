import { Body, Controller, Delete, Get, HttpCode, Inject, Post, Query, Res } from '@nestjs/common'
import {
  type FiltroExecucoes,
  filtroExecucoesSchema,
  filtroLogsSchema,
  pularExecucaoSchema,
} from '@repo/models'
import { zod } from '@repo/servidor'
import type { Response } from 'express'
import type { z } from 'zod'
import { Id } from '../../comum/id'
import { Pessoa, type SessaoAtiva } from '../sessao/sessao.guard'
import { ExecucoesService } from './execucoes.service'

type FiltroLogs = z.infer<typeof filtroLogsSchema>

@Controller('execucoes')
export class ExecucoesController {
  constructor(@Inject(ExecucoesService) private readonly servico: ExecucoesService) {}

  @Get()
  listar(@Query(zod(filtroExecucoesSchema)) filtro: FiltroExecucoes) {
    return this.servico.listar(filtro)
  }

  @Get(':id')
  obter(@Id() id: string) {
    return this.servico.obter(id)
  }

  @Get(':id/logs')
  logs(@Id() id: string, @Query(zod(filtroLogsSchema)) f: FiltroLogs) {
    return this.servico.lerLogs(id, f.tentativaId, f.depoisDe, f.limite)
  }

  @Get(':id/logs/download')
  async baixar(@Id() id: string, @Query(zod(filtroLogsSchema)) f: FiltroLogs, @Res() res: Response) {
    res.set({
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="execucao-${id}.log"`,
    })
    for await (const bloco of this.servico.exportarLogs(id, f.tentativaId)) res.write(bloco)
    res.end()
  }

  @Post(':id/cancelar')
  @HttpCode(204)
  cancelar(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    return this.servico.cancelar(id, p.email)
  }

  @Post(':id/pular')
  @HttpCode(204)
  pular(
    @Id() id: string,
    @Body(zod(pularExecucaoSchema)) { motivo }: z.infer<typeof pularExecucaoSchema>,
    @Pessoa() p: SessaoAtiva,
  ) {
    return this.servico.pular(id, motivo, p.email)
  }

  @Delete(':id/pular')
  @HttpCode(204)
  desfazerPulo(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    return this.servico.desfazerPulo(id, p.email)
  }

  @Post(':id/reexecutar')
  reexecutar(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    return this.servico.reexecutar(id, p.email)
  }
}
