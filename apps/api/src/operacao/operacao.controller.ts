import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common'
import {
  type AlertaEntrada,
  alertaEntradaSchema,
  FUSO_PADRAO,
  idSchema,
  type Painel,
  paginacaoSchema,
} from '@repo/models'
import { cifrar, ErroApi, zod } from '@repo/servidor'
import { desc, eq, inArray, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { db, iso } from '../db/banco'
import { alertas, eventos } from '../db/schema'
import { env } from '../env'
import { Publico } from '../sessao/sessao'

const Id = () => Param('id', zod(idSchema))
type Totais = Omit<Painel, 'porDia' | 'proximas' | 'problemas'>

const estado = (e: string) => sql.raw(`(select count(*)::int from execucoes where estado in (${e}))`)

// O banco trabalha em UTC; os dias do painel seguem o horário de Brasília
const HOJE = sql`(now() at time zone ${sql.raw(`'${FUSO_PADRAO}'`)})::date`

@Controller()
export class OperacaoController {
  @Publico()
  @Get('saude/vivo')
  vivo() {
    return { ok: true }
  }

  @Publico()
  @Get('saude/pronto')
  async pronto() {
    await db.execute(sql`select 1`)
    return { ok: true }
  }

  @Get('painel')
  async painel(): Promise<Painel> {
    const [totais, porDia, proximas, problemas] = await Promise.all([
      db.execute<Totais & Record<string, unknown>>(sql`select
        ${estado("'pendente','em_execucao','cancelando'")} as rodando,
        ${estado("'na_fila','aguardando_retentativa','agendada'")} as "naFila",
        ${estado("'atrasada'")} as atrasadas,
        (select count(*)::int from execucoes where estado = 'em_execucao' and demorando_desde is not null) as demorando,
        (select count(*)::int from workers where ativo) as "vmsTotal",
        (select count(*)::int from workers where ativo and ultimo_sinal_em > now() - interval '35 seconds') as "vmsOnline",
        coalesce(sum(concluidas), 0)::int as "concluidas30d", coalesce(sum(falhas), 0)::int as "falhas30d",
        coalesce(sum(economia_s), 0) as "economia30dS"
        from resumos where dia > ${HOJE} - 30`),
      db.execute<Painel['porDia'][number]>(sql`select d::date::text as dia,
        coalesce(sum(r.concluidas), 0)::int as concluidas, coalesce(sum(r.falhas), 0)::int as falhas
        from generate_series(${HOJE} - 13, ${HOJE}, interval '1 day') d
        left join resumos r on r.dia = d::date group by d order by d`),
      db.execute<Painel['proximas'][number]>(sql`select g.id as "agendamentoId", g.nome as agendamento,
        a.id as "automacaoId", a.nome as automacao, ${iso(sql`g.proxima_em`)} as em
        from agendamentos g join automacoes a on a.id = g.automacao_id
        where g.ativo and a.ativo and g.arquivado_em is null and g.proxima_em is not null
        order by g.proxima_em limit 8`),
      db
        .select()
        .from(eventos)
        .where(
          inArray(eventos.tipo, [
            'execucao_falhou',
            'execucao_interrompida',
            'execucao_demorando',
            'vm_offline',
          ]),
        )
        .orderBy(desc(eventos.em))
        .limit(8),
    ])
    const [linha] = totais.rows
    if (!linha) throw new ErroApi(500, 'interno', 'Não foi possível montar o painel.')
    return {
      ...linha,
      porDia: porDia.rows,
      proximas: proximas.rows,
      problemas: problemas.map((e) => ({ ...e, em: e.em.toISOString() })),
    }
  }

  @Get('eventos')
  async eventos(@Query(zod(paginacaoSchema)) { pagina, porPagina }: z.infer<typeof paginacaoSchema>) {
    const [itens, total] = await Promise.all([
      db
        .select()
        .from(eventos)
        .orderBy(desc(eventos.em))
        .limit(porPagina)
        .offset((pagina - 1) * porPagina),
      db.$count(eventos),
    ])
    return { itens, total, pagina, porPagina }
  }

  /** O endereço do webhook costuma conter um segredo: não volta para a tela. */
  @Get('alertas')
  async alertas() {
    const { rows } = await db.execute(sql`select a.id, a.nome, a.eventos, a.ativo,
      (select e.erro from entregas e where e.alerta_id = a.id order by e.em desc limit 1) as "ultimaFalha"
      from alertas a order by a.nome`)
    return rows
  }

  @Post('alertas')
  @HttpCode(204)
  async criarAlerta(@Body(zod(alertaEntradaSchema)) { url, ...dados }: AlertaEntrada) {
    if (!url)
      throw new ErroApi(400, 'dados_invalidos', 'Informe o link do webhook.', { url: 'Informe o link' })
    await db.insert(alertas).values({ ...dados, urlCifrada: cifrar(url, env.CHAVE_CIFRA) })
  }

  @Put('alertas/:id')
  @HttpCode(204)
  async alterarAlerta(@Id() id: string, @Body(zod(alertaEntradaSchema)) { url, ...dados }: AlertaEntrada) {
    // Link em branco mantém o que já estava gravado
    const urlCifrada = url ? cifrar(url, env.CHAVE_CIFRA) : undefined
    await db
      .update(alertas)
      .set({ ...dados, urlCifrada })
      .where(eq(alertas.id, id))
  }

  @Delete('alertas/:id')
  @HttpCode(204)
  async removerAlerta(@Id() id: string) {
    await db.delete(alertas).where(eq(alertas.id, id))
  }
}
