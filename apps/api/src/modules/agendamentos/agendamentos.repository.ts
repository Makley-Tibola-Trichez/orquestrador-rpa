import { Inject, Injectable } from '@nestjs/common'
import type { MetricasAgendamento } from '@repo/models'
import { and, eq, gt, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { iso } from '../../db/banco'
import { PROXIMA_PREVISTA } from '../../db/consultas'
import { agendamentos, automacoes, calendarios, diasPulados, execucoes, pools } from '../../db/schema'

export type LinhaAgendamento = typeof agendamentos.$inferSelect

@Injectable()
export class AgendamentosRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  listar() {
    return this.banco.conexao
      .select({ agendamento: agendamentos, automacao: automacoes.nome, pool: pools.nome })
      .from(agendamentos)
      .innerJoin(automacoes, eq(automacoes.id, agendamentos.automacaoId))
      .innerJoin(pools, eq(pools.id, agendamentos.poolId))
      .where(and(isNull(agendamentos.arquivadoEm), eq(agendamentos.tecnico, false)))
      .orderBy(automacoes.nome, agendamentos.nome)
  }

  /** Data da próxima execução que não foi pulada, por agendamento. */
  async listarProximas() {
    const { rows } = await this.banco.conexao.execute<{ id: string; em: string }>(sql`
      select g.id, ${iso(PROXIMA_PREVISTA)} as em from agendamentos g
      where g.ativo and g.arquivado_em is null and g.proxima_em is not null`)
    return new Map(rows.map(({ id, em }) => [id, em]))
  }

  /** IDs dos agendamentos com horário que podem ter execuções registradas com antecedência. */
  async listarComHorario(filtro: { automacaoId?: string; calendarioId?: string } = {}) {
    const linhas = await this.banco.conexao
      .select({ id: agendamentos.id })
      .from(agendamentos)
      .where(
        and(
          isNull(agendamentos.arquivadoEm),
          ne(agendamentos.tipo, 'manual'),
          filtro.automacaoId ? eq(agendamentos.automacaoId, filtro.automacaoId) : undefined,
          filtro.calendarioId ? eq(agendamentos.calendarioId, filtro.calendarioId) : undefined,
        ),
      )
    return linhas.map(({ id }) => id)
  }

  async tipoDaAutomacao(id: string) {
    const [automacao] = await this.banco.conexao
      .select({ tipo: automacoes.tipo })
      .from(automacoes)
      .where(eq(automacoes.id, id))
      // Impede que o tipo mude enquanto o agendamento é gravado
      .for('share')
    return automacao?.tipo
  }

  async automacaoAtiva(id: string) {
    const [automacao] = await this.banco.conexao
      .select({ ativo: automacoes.ativo })
      .from(automacoes)
      .where(eq(automacoes.id, id))
    return automacao?.ativo ?? false
  }

  /** Totais de sempre pelo resumo diário; a mediana usa as execuções ainda guardadas. */
  async listarMetricas() {
    const { rows } = await this.banco.conexao.execute<
      MetricasAgendamento & Record<string, unknown> & { id: string }
    >(sql`
      select r.agendamento_id as id, sum(r.concluidas)::int as concluidas, sum(r.falhas)::int as falhas,
        sum(r.duracao_s) / nullif(sum(r.concluidas), 0) as "mediaS", sum(r.economia_s) as "economiaS",
        (select percentile_cont(0.5) within group (order by extract(epoch from t.encerrada_em - t.iniciada_em))
          from tentativas t join execucoes e on e.id = t.execucao_id
          where e.agendamento_id = r.agendamento_id and t.resultado = 'concluida') as "medianaS"
      from resumos r group by r.agendamento_id`)
    return new Map(rows.map(({ id, ...metricas }): [string, MetricasAgendamento] => [id, metricas]))
  }

  async buscar(id: string) {
    const [agendamento] = await this.banco.conexao.select().from(agendamentos).where(this.naoArquivado(id))
    return agendamento
  }

  /** Impede que o gerador e uma edição na tela mexam no mesmo agendamento ao mesmo tempo. */
  async travar(id: string) {
    const [agendamento] = await this.banco
      .exigirTransacao()
      .select()
      .from(agendamentos)
      .where(this.naoArquivado(id))
      .for('update')
    return agendamento
  }

  /** IDs dos agendamentos cuja hora já chegou. */
  listarVencidos(limite: number) {
    return this.banco.conexao
      .select({ id: agendamentos.id })
      .from(agendamentos)
      .innerJoin(automacoes, eq(automacoes.id, agendamentos.automacaoId))
      .where(
        sql`${agendamentos.proximaEm} <= now() and ${agendamentos.ativo} and ${agendamentos.arquivadoEm} is null and ${automacoes.ativo}`,
      )
      .limit(limite)
  }

  async inserir(dados: typeof agendamentos.$inferInsert) {
    const [agendamento] = await this.banco.conexao.insert(agendamentos).values(dados).returning()
    return agendamento
  }

  async atualizar(id: string, dados: Partial<LinhaAgendamento>) {
    const [agendamento] = await this.banco.conexao
      .update(agendamentos)
      .set(dados)
      .where(eq(agendamentos.id, id))
      .returning()
    return agendamento
  }

  async remover(id: string) {
    await this.banco.conexao.delete(agendamentos).where(eq(agendamentos.id, id))
  }

  // ---- Execuções deste agendamento

  /**
   * Apaga as registradas para o futuro que ainda vão rodar. As adiadas cujo horário original já passou não
   * podem ser recalculadas, então só saem com `todas`.
   */
  async removerRegistradas(id: string, todas: boolean) {
    await this.banco.conexao
      .delete(execucoes)
      .where(
        and(
          eq(execucoes.agendamentoId, id),
          eq(execucoes.estado, 'agendada'),
          todas ? undefined : or(isNull(execucoes.adiadaDe), gt(execucoes.adiadaDe, new Date())),
        ),
      )
  }

  /** Sobras de horários que já passaram. As adiadas têm tratamento próprio. */
  async removerRegistradasVencidas(id: string, ate: Date) {
    await this.banco.conexao
      .delete(execucoes)
      .where(
        and(
          eq(execucoes.agendamentoId, id),
          eq(execucoes.estado, 'agendada'),
          isNull(execucoes.adiadaDe),
          lte(execucoes.previstoPara, ate),
        ),
      )
  }

  /** Execuções futuras puladas por uma pessoa. Uma ignorada com data futura só existe assim. */
  listarPuladas(id: string) {
    return this.banco.conexao
      .select({ id: execucoes.id, previstoPara: execucoes.previstoPara, motivo: execucoes.motivo })
      .from(execucoes)
      .where(this.pulada(id))
  }

  async removerPuladas(id: string, ids?: string[]) {
    if (ids?.length === 0) return
    await this.banco.conexao
      .delete(execucoes)
      .where(and(this.pulada(id), ids ? inArray(execucoes.id, ids) : undefined))
  }

  listarRegistradas(id: string) {
    return this.banco.conexao
      .select({ id: execucoes.id, previstoPara: execucoes.previstoPara })
      .from(execucoes)
      .where(and(eq(execucoes.agendamentoId, id), eq(execucoes.estado, 'agendada')))
  }

  /** Adiadas cuja hora chegou. As outras são tratadas pelo gerador, junto com as regras de atraso. */
  async listarAdiadasVencidas() {
    const { rows } = await this.banco.conexao.execute<{ agendamentoId: string; previstoPara: string }>(sql`
      select e.agendamento_id as "agendamentoId", ${iso(sql`e.previsto_para`)} as "previstoPara"
      from execucoes e join agendamentos g on g.id = e.agendamento_id
      join automacoes a on a.id = g.automacao_id
      where e.estado = 'agendada' and e.disponivel_em <= now() and g.ativo and a.ativo
        and (g.proxima_em is null or g.proxima_em > now())
      order by e.previsto_para limit 200`)
    return rows
  }

  async temHistorico(id: string) {
    return (await this.banco.conexao.$count(execucoes, eq(execucoes.agendamentoId, id))) > 0
  }

  // ---- Dias em que não roda

  async buscarCalendario(id: string) {
    const [calendario] = await this.banco.conexao.select().from(calendarios).where(eq(calendarios.id, id))
    return calendario
  }

  listarDiasPulados(agendamentoId: string) {
    return this.banco.conexao.select().from(diasPulados).where(eq(diasPulados.agendamentoId, agendamentoId))
  }

  async gravarDiaPulado(dados: typeof diasPulados.$inferInsert) {
    await this.banco.conexao
      .insert(diasPulados)
      .values(dados)
      .onConflictDoUpdate({
        target: [diasPulados.agendamentoId, diasPulados.dia],
        set: { motivo: dados.motivo },
      })
  }

  async removerDiaPulado(agendamentoId: string, dia: string) {
    await this.banco.conexao
      .delete(diasPulados)
      .where(and(eq(diasPulados.agendamentoId, agendamentoId), eq(diasPulados.dia, dia)))
  }

  private pulada(agendamentoId: string) {
    return and(
      eq(execucoes.agendamentoId, agendamentoId),
      eq(execucoes.estado, 'ignorada'),
      gt(execucoes.previstoPara, new Date()),
    )
  }

  private naoArquivado(id: string) {
    return and(eq(agendamentos.id, id), isNull(agendamentos.arquivadoEm))
  }
}
