import { Controller, Get, HttpCode, Inject, Param, Post, Query, Res } from '@nestjs/common'
import { type FiltroExecucoes, filtroExecucoesSchema, filtroLogsSchema, idSchema } from '@repo/models'
import { naoEncontrado, zod } from '@repo/servidor'
import { and, asc, desc, eq, getTableColumns, gt, type SQL } from 'drizzle-orm'
import type { Response } from 'express'
import type { z } from 'zod'
import { db } from '../db/banco'
import {
  agendamentos,
  automacoes,
  execucoes,
  logs,
  pools,
  tentativas,
  transicoes,
  workers,
} from '../db/schema'
import { Pessoa, type SessaoAtiva } from '../sessao/sessao'
import { DespachoService } from './despacho.service'
import { NucleoService } from './nucleo.service'

const Id = () => Param('id', zod(idSchema))
const TAMANHO_LOTE = 5000

const selecionar = (onde: SQL | undefined) =>
  db
    .select({
      ...getTableColumns(execucoes),
      automacao: automacoes.nome,
      agendamento: agendamentos.nome,
      pool: pools.nome,
      vm: workers.nome,
    })
    .from(execucoes)
    .innerJoin(automacoes, eq(automacoes.id, execucoes.automacaoId))
    .innerJoin(agendamentos, eq(agendamentos.id, execucoes.agendamentoId))
    .innerJoin(pools, eq(pools.id, execucoes.poolId))
    .leftJoin(workers, eq(workers.id, execucoes.workerId))
    .where(onde)

@Controller('execucoes')
export class ExecucoesController {
  constructor(
    @Inject(NucleoService) private readonly nucleo: NucleoService,
    @Inject(DespachoService) private readonly despacho: DespachoService,
  ) {}

  @Get()
  async listar(@Query(zod(filtroExecucoesSchema)) f: FiltroExecucoes) {
    const onde = and(
      f.estado ? eq(execucoes.estado, f.estado) : undefined,
      f.automacaoId ? eq(execucoes.automacaoId, f.automacaoId) : undefined,
      f.agendamentoId ? eq(execucoes.agendamentoId, f.agendamentoId) : undefined,
      f.poolId ? eq(execucoes.poolId, f.poolId) : undefined,
    )
    const [itens, total] = await Promise.all([
      selecionar(onde)
        .orderBy(desc(execucoes.previstoPara), desc(execucoes.id))
        .limit(f.porPagina)
        .offset((f.pagina - 1) * f.porPagina),
      db.$count(execucoes, onde),
    ])
    return { itens, total, pagina: f.pagina, porPagina: f.porPagina }
  }

  @Get(':id')
  async obter(@Id() id: string) {
    const [execucao] = await selecionar(eq(execucoes.id, id))
    if (!execucao) throw naoEncontrado('Execução')
    const [listaTentativas, listaTransicoes] = await Promise.all([
      db
        .select({ ...getTableColumns(tentativas), vm: workers.nome })
        .from(tentativas)
        .innerJoin(workers, eq(workers.id, tentativas.workerId))
        .where(eq(tentativas.execucaoId, id))
        .orderBy(tentativas.numero),
      db.select().from(transicoes).where(eq(transicoes.execucaoId, id)).orderBy(transicoes.id),
    ])
    return { ...execucao, tentativas: listaTentativas, transicoes: listaTransicoes }
  }

  @Get(':id/logs')
  logs(@Id() id: string, @Query(zod(filtroLogsSchema)) f: z.infer<typeof filtroLogsSchema>) {
    return this.lerLogs(id, f.tentativaId, f.depoisDe, f.limite)
  }

  @Get(':id/logs/download')
  async baixar(
    @Id() id: string,
    @Query(zod(filtroLogsSchema)) f: z.infer<typeof filtroLogsSchema>,
    @Res() res: Response,
  ) {
    res.set({
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="execucao-${id}.log"`,
    })
    let depoisDe = -1
    for (;;) {
      const linhas = await this.lerLogs(id, f.tentativaId, depoisDe, TAMANHO_LOTE)
      res.write(linhas.map((l) => `${l.em.toISOString()} [${l.nivel}] ${l.texto}\n`).join(''))
      depoisDe = linhas.at(-1)?.sequencia ?? depoisDe
      if (linhas.length < TAMANHO_LOTE) break
    }
    res.end()
  }

  @Post(':id/cancelar')
  @HttpCode(204)
  async cancelar(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    await this.nucleo.transacao(async (ctx) => {
      await this.nucleo.cancelar(ctx, await this.nucleo.travar(ctx, id), p.email)
    })
    void this.despacho.despachar()
  }

  /** Cria outra execução com os mesmos parâmetros; a original não muda. */
  @Post(':id/reexecutar')
  async reexecutar(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    const nova = await this.nucleo.transacao(async (ctx) => {
      const original = await this.nucleo.travar(ctx, id)
      const [agendamento] = await ctx.tx
        .select()
        .from(agendamentos)
        .where(eq(agendamentos.id, original.agendamentoId))
      if (!agendamento) throw naoEncontrado('Agendamento')
      return this.nucleo.criar(ctx, agendamento, {
        origem: 'manual',
        previstoPara: new Date(),
        parametros: original.parametros,
        criadaPor: p.email,
      })
    })
    void this.despacho.despachar()
    return { id: nova?.id }
  }

  private lerLogs(execucaoId: string, tentativaId: string, depoisDe: number, limite: number) {
    return db
      .select({ sequencia: logs.sequencia, em: logs.em, nivel: logs.nivel, texto: logs.texto })
      .from(logs)
      .innerJoin(tentativas, eq(tentativas.id, logs.tentativaId))
      .where(
        and(
          eq(tentativas.execucaoId, execucaoId),
          eq(logs.tentativaId, tentativaId),
          gt(logs.sequencia, depoisDe),
        ),
      )
      .orderBy(asc(logs.sequencia))
      .limit(limite)
  }
}
