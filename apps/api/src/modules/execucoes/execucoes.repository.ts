import { Inject, Injectable } from '@nestjs/common'
import { ESTADOS_FINAIS, type FiltroExecucoes, type OrigemExecucao } from '@repo/models'
import { and, asc, desc, eq, getTableColumns, gt, inArray, lt, ne, not, or, type SQL, sql } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import {
  agendamentos,
  automacoes,
  execucoes,
  pools,
  processos,
  resumos,
  transicoes,
  workers,
} from '../../db/schema'
import { AGUARDANDO, NA_VM } from './execucoes.regras'

export type LinhaExecucao = typeof execucoes.$inferSelect
export type LinhaAgendamento = typeof agendamentos.$inferSelect

/** Registradas com antecedência: as que vão rodar e as que uma pessoa pulou. */
const futuras = () =>
  or(
    eq(execucoes.estado, 'agendada'),
    and(eq(execucoes.estado, 'ignorada'), gt(execucoes.previstoPara, new Date())),
  ) ?? sql`false`

@Injectable()
export class ExecucoesRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  // ---- Consultas da tela

  async listar(filtro: FiltroExecucoes) {
    const proximas = filtro.periodo === 'proximas'
    const onde = and(
      proximas ? futuras() : not(futuras()),
      filtro.estado ? eq(execucoes.estado, filtro.estado) : undefined,
      filtro.automacaoId ? eq(execucoes.automacaoId, filtro.automacaoId) : undefined,
      filtro.agendamentoId ? eq(execucoes.agendamentoId, filtro.agendamentoId) : undefined,
      filtro.poolId ? eq(execucoes.poolId, filtro.poolId) : undefined,
      filtro.origem === 'fila' ? eq(execucoes.origem, 'fila') : undefined,
      filtro.origem === 'comum' ? ne(execucoes.origem, 'fila') : undefined,
    )
    const [itens, total] = await Promise.all([
      this.comNomes(onde)
        .orderBy(...(proximas ? [asc(execucoes.previstoPara)] : [desc(execucoes.previstoPara)]), execucoes.id)
        .limit(filtro.porPagina)
        .offset((filtro.pagina - 1) * filtro.porPagina),
      this.banco.conexao.$count(execucoes, onde),
    ])
    return { itens, total }
  }

  async buscarComNomes(id: string) {
    const [execucao] = await this.comNomes(eq(execucoes.id, id))
    return execucao
  }

  listarTransicoes(execucaoId: string) {
    return this.banco.conexao
      .select()
      .from(transicoes)
      .where(eq(transicoes.execucaoId, execucaoId))
      .orderBy(transicoes.id)
  }

  private comNomes(onde: SQL | undefined) {
    return this.banco.conexao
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
  }

  // ---- Leitura para mudar o estado

  /**
   * Trava a linha até o fim da transação (`select ... for update`). Quem quiser mudar a mesma execução
   * espera, então duas mudanças nunca partem do mesmo estado antigo.
   */
  async travar(id: string) {
    const [execucao] = await this.banco
      .exigirTransacao()
      .select()
      .from(execucoes)
      .where(eq(execucoes.id, id))
      .for('update')
    return execucao
  }

  async travarPrevista(agendamentoId: string, previstoPara: Date) {
    const [execucao] = await this.banco
      .exigirTransacao()
      .select()
      .from(execucoes)
      .where(
        and(
          eq(execucoes.agendamentoId, agendamentoId),
          eq(execucoes.previstoPara, previstoPara),
          eq(execucoes.origem, 'agendada'),
        ),
      )
      .for('update')
    return execucao
  }

  /** Execuções do agendamento que ainda ocupam lugar; as registradas para o futuro não contam. */
  travarAbertasDoAgendamento(agendamentoId: string) {
    const abertas = [...AGUARDANDO, ...NA_VM]
    return this.banco
      .exigirTransacao()
      .select()
      .from(execucoes)
      .where(and(eq(execucoes.agendamentoId, agendamentoId), inArray(execucoes.estado, abertas)))
      .for('update')
  }

  async buscarAgendamento(id: string) {
    const [agendamento] = await this.banco.conexao.select().from(agendamentos).where(eq(agendamentos.id, id))
    return agendamento
  }

  /** Dados do cadastro que são copiados para a execução ao criá-la. */
  async buscarBaseDaAutomacao(automacaoId: string) {
    const [base] = await this.banco.conexao
      .select({
        tempoLimiteMin: automacoes.tempoLimiteMin,
        retentativas: automacoes.retentativas,
        esperaRetentativaS: automacoes.esperaRetentativaS,
        tempoManualMin: processos.tempoManualMin,
      })
      .from(automacoes)
      .innerJoin(processos, eq(processos.id, automacoes.processoId))
      .where(eq(automacoes.id, automacaoId))
    return base
  }

  async buscarCodigosSemRetentativa(automacaoId: string) {
    const [linha] = await this.banco.conexao
      .select({ codigos: automacoes.codigosSemRetentativa })
      .from(automacoes)
      .where(eq(automacoes.id, automacaoId))
    return linha?.codigos ?? ''
  }

  // ---- Escrita

  /** Devolve `undefined` quando o agendamento já tem uma execução para a mesma hora: a primeira vale. */
  async inserir(dados: typeof execucoes.$inferInsert) {
    const [execucao] = await this.banco.conexao
      .insert(execucoes)
      .values(dados)
      .onConflictDoNothing()
      .returning()
    return execucao
  }

  /** Registro antecipado. Horário que já tem execução, inclusive pulada, fica como está. */
  async inserirVarias(dados: Array<typeof execucoes.$inferInsert>) {
    if (dados.length === 0) return 0
    const inseridas = await this.banco.conexao
      .insert(execucoes)
      .values(dados)
      .onConflictDoNothing()
      .returning({ id: execucoes.id })
    return inseridas.length
  }

  async atualizar(id: string, dados: Partial<LinhaExecucao>) {
    const [execucao] = await this.banco.conexao
      .update(execucoes)
      .set(dados)
      .where(eq(execucoes.id, id))
      .returning()
    return execucao
  }

  async remover(id: string) {
    await this.banco.conexao.delete(execucoes).where(eq(execucoes.id, id))
  }

  async inserirTransicao(dados: typeof transicoes.$inferInsert) {
    await this.banco.conexao.insert(transicoes).values(dados)
  }

  /** Soma ao total do dia. Estes totais continuam depois que as execuções antigas são apagadas. */
  async somarResumo(dados: Required<typeof resumos.$inferInsert>) {
    await this.banco.conexao
      .insert(resumos)
      .values(dados)
      .onConflictDoUpdate({
        target: [resumos.agendamentoId, resumos.dia],
        set: {
          concluidas: sql`${resumos.concluidas} + excluded.concluidas`,
          falhas: sql`${resumos.falhas} + excluded.falhas`,
          duracaoS: sql`${resumos.duracaoS} + excluded.duracao_s`,
          economiaS: sql`${resumos.economiaS} + excluded.economia_s`,
        },
      })
  }

  // ---- Rotinas periódicas

  /** Sem VM vale a tolerância do agendamento; esperando vaga, o limite geral da fila. */
  async listarQueEsperaramDemais(filaMaximaS: number) {
    const { rows } = await this.banco.conexao.execute<{ id: string }>(sql`
      select e.id from execucoes e join agendamentos g on g.id = e.agendamento_id
      where (e.estado = 'atrasada' and e.origem = 'agendada'
          and e.disponivel_em < now() - g.tolerancia_min * interval '1 minute'
          and e.criada_em < now() - g.tolerancia_min * interval '1 minute')
        or (e.estado in ('atrasada', 'na_fila')
          and e.disponivel_em < now() - ${filaMaximaS} * interval '1 second')`)
    return rows
  }

  /** Passou de uma vez e meia a mediana das últimas 100 do agendamento, com pelo menos 5 de referência. */
  async listarDemoradas() {
    const { rows } = await this.banco.conexao.execute<{
      id: string
      nome: string
      automacaoId: string
      origem: OrigemExecucao
    }>(sql`
      select e.id, g.nome, e.automacao_id as "automacaoId", e.origem from execucoes e join agendamentos g on g.id = e.agendamento_id
      cross join lateral (
        select count(*) as total,
          percentile_cont(0.5) within group (order by extract(epoch from t.encerrada_em - t.iniciada_em)) as mediana
        from (select x.id from execucoes x where x.automacao_id = e.automacao_id and x.agendamento_id = g.id
          and x.estado = 'concluida' order by x.previsto_para desc limit 100) r
        join tentativas t on t.execucao_id = r.id and t.resultado = 'concluida') m
      join tentativas atual on atual.execucao_id = e.id and atual.encerrada_em is null
      where e.estado = 'em_execucao' and e.demorando_desde is null and m.total >= 5
        and extract(epoch from now() - atual.iniciada_em) > greatest(60, m.mediana * 1.5)`)
    return rows
  }

  /** Execução em andamento nunca é apagada. */
  async apagarAntigas(dias: number) {
    await this.banco.conexao
      .delete(execucoes)
      .where(
        and(
          lt(execucoes.encerradaEm, sql`now() - ${dias} * interval '1 day'`),
          inArray(execucoes.estado, [...ESTADOS_FINAIS]),
        ),
      )
  }
}
