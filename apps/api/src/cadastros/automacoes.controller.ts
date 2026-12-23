import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common'
import { type AutomacaoEntrada, automacaoEntradaSchema, type AutomacaoResumo, idSchema } from '@repo/models'
import { naoEncontrado, zod } from '@repo/servidor'
import { eq, type SQL, sql } from 'drizzle-orm'
import { z } from 'zod'
import { auditar, db, iso } from '../db/banco'
import { automacoes, automacoesSegredos } from '../db/schema'
import { Pessoa, type SessaoAtiva } from '../sessao/sessao'

const vinculosSchema = z.object({ segredoIds: z.array(idSchema).max(200) })

const contar = (estados: SQL) =>
  sql`(select count(*)::int from execucoes e where e.automacao_id = a.id and ${estados})`

const consultar = async (filtro: SQL) => {
  const { rows } = await db.execute<AutomacaoResumo & Record<string, unknown>>(sql`
    select a.id, a.nome, a.chave, a.descricao, a.area_id as "areaId", a.processo_id as "processoId",
      a.gitlab_url as "gitlabUrl", a.limite, a.tempo_limite_min as "tempoLimiteMin", a.retentativas,
      a.espera_retentativa_s as "esperaRetentativaS", a.ativo, ar.nome as area, p.nome as processo,
      ${contar(sql`e.estado in ('pendente', 'em_execucao', 'cancelando')`)} as rodando,
      ${contar(sql`e.estado in ('na_fila', 'aguardando_retentativa', 'agendada')`)} as "naFila",
      ${contar(sql`e.estado = 'atrasada'`)} as atrasadas,
      ${contar(sql`e.estado = 'em_execucao' and e.demorando_desde is not null`)} as demorando,
      (select count(*)::int from workers w where w.ativo and exists (
        select 1 from jsonb_array_elements(w.instalacoes) i
        where i->>'chave' = a.chave and i->'manifesto' <> 'null'::jsonb)) as "vmsInstaladas",
      (select count(*)::int from agendamentos g where g.automacao_id = a.id and g.ativo
        and g.arquivado_em is null) as "agendamentosAtivos",
      (select ${iso(sql`min(g.proxima_em)`)} from agendamentos g where g.automacao_id = a.id and g.ativo
        and g.arquivado_em is null and a.ativo) as "proximaEm"
    from automacoes a join areas ar on ar.id = a.area_id join processos p on p.id = a.processo_id
    where ${filtro} order by a.nome`)
  return rows
}

@Controller('automacoes')
export class AutomacoesController {
  @Get()
  listar() {
    return consultar(sql`true`)
  }

  @Get(':id')
  async obter(@Param('id', zod(idSchema)) id: string) {
    const [automacao] = await consultar(sql`a.id = ${id}`)
    if (!automacao) throw naoEncontrado('Automação')
    return automacao
  }

  @Post()
  async criar(@Body(zod(automacaoEntradaSchema)) dados: AutomacaoEntrada) {
    return (await db.insert(automacoes).values(dados).returning())[0]
  }

  @Put(':id')
  async alterar(
    @Param('id', zod(idSchema)) id: string,
    @Body(zod(automacaoEntradaSchema)) dados: AutomacaoEntrada,
  ) {
    return (await db.update(automacoes).set(dados).where(eq(automacoes.id, id)).returning())[0]
  }

  @Delete(':id')
  @HttpCode(204)
  async remover(@Param('id', zod(idSchema)) id: string) {
    await db.delete(automacoes).where(eq(automacoes.id, id))
  }

  @Get(':id/segredos')
  async segredos(@Param('id', zod(idSchema)) id: string) {
    const linhas = await db.select().from(automacoesSegredos).where(eq(automacoesSegredos.automacaoId, id))
    return linhas.map((l) => l.segredoId)
  }

  @Put(':id/segredos')
  @HttpCode(204)
  async vincular(
    @Param('id', zod(idSchema)) id: string,
    @Body(zod(vinculosSchema)) { segredoIds }: z.infer<typeof vinculosSchema>,
    @Pessoa() p: SessaoAtiva,
  ) {
    await db.transaction(async (tx) => {
      await tx.delete(automacoesSegredos).where(eq(automacoesSegredos.automacaoId, id))
      const vinculos = [...new Set(segredoIds)].map((segredoId) => ({ automacaoId: id, segredoId }))
      if (vinculos.length > 0) await tx.insert(automacoesSegredos).values(vinculos)
    })
    await auditar(p.email, 'segredo.vincular', id)
  }
}
