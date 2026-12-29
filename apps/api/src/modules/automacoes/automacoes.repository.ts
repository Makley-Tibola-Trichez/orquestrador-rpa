import { Inject, Injectable } from '@nestjs/common'
import type { AutomacaoEntrada, AutomacaoResumo } from '@repo/models'
import { and, eq, inArray, isNull, type SQL, sql } from 'drizzle-orm'
import { iso } from '../../db/banco'
import { BancoService } from '../../db/banco.service'
import { PROXIMA_PREVISTA } from '../../db/consultas'
import {
  agendamentos,
  automacoes,
  automacoesSegredos,
  execucoes,
  filaItens,
  filas,
  filasVms,
  workers,
} from '../../db/schema'

type Cadastro = Omit<AutomacaoEntrada, 'vmIds'>

const contarExecucoes = (condicao: SQL) =>
  sql`(select count(*)::int from execucoes e where e.automacao_id = a.id and ${condicao})`

@Injectable()
export class AutomacoesRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  listar() {
    return this.consultarResumos(sql`true`)
  }

  async buscar(id: string) {
    const [automacao] = await this.consultarResumos(sql`a.id = ${id}`)
    return automacao
  }

  async inserir(dados: Cadastro) {
    const [linha] = await this.banco.conexao.insert(automacoes).values(dados).returning()
    return linha
  }

  /** Impede que duas edições troquem o tipo ao mesmo tempo. */
  async travar(id: string) {
    const [linha] = await this.banco
      .exigirTransacao()
      .select()
      .from(automacoes)
      .where(eq(automacoes.id, id))
      .for('update')
    return linha
  }

  async atualizar(id: string, dados: Cadastro) {
    const [linha] = await this.banco.conexao
      .update(automacoes)
      .set(dados)
      .where(eq(automacoes.id, id))
      .returning()
    return linha
  }

  /** O agendamento do sistema sai junto; histórico ou item registrado impede a exclusão. */
  async remover(id: string) {
    await this.banco.transacao(async () => {
      const { conexao } = this.banco
      await conexao
        .delete(agendamentos)
        .where(and(eq(agendamentos.automacaoId, id), eq(agendamentos.tecnico, true)))
      await conexao.delete(automacoes).where(eq(automacoes.id, id))
    })
  }

  // ---- Tipo

  temExecucoes(id: string) {
    return this.existe(sql`select 1 from ${execucoes} where ${execucoes.automacaoId} = ${id}`)
  }

  temItens(id: string) {
    return this.existe(sql`select 1 from ${filaItens} where ${filaItens.filaId} = ${id}`)
  }

  async temAgendamentos(id: string) {
    const proprios = and(
      eq(agendamentos.automacaoId, id),
      eq(agendamentos.tecnico, false),
      isNull(agendamentos.arquivadoEm),
    )
    return (await this.banco.conexao.$count(agendamentos, proprios)) > 0
  }

  async buscarAgendamentoTecnico(automacaoId: string) {
    const [agendamento] = await this.banco.conexao
      .select()
      .from(agendamentos)
      .where(and(eq(agendamentos.automacaoId, automacaoId), eq(agendamentos.tecnico, true)))
    return agendamento
  }

  /** Cria ou atualiza o agendamento que o sistema usa por trás dos tipos execução e fila. */
  async gravarAgendamentoTecnico(automacaoId: string, nome: string, poolId: string, prioridade: number) {
    const dados = { nome, poolId, prioridade, ativo: true, arquivadoEm: null }
    await this.banco.conexao
      .insert(agendamentos)
      .values({
        ...dados,
        automacaoId,
        tecnico: true,
        tipo: 'manual',
        fuso: 'America/Sao_Paulo',
        ancora: new Date(),
        sobreposicao: 'simultanea',
        politicaPerdidas: 'ignorar',
      })
      .onConflictDoUpdate({
        target: agendamentos.automacaoId,
        targetWhere: sql`${agendamentos.tecnico}`,
        set: dados,
      })
  }

  /** Fica arquivado, e não apagado, para os totais do que já rodou continuarem. */
  async arquivarAgendamentoTecnico(automacaoId: string) {
    await this.banco.conexao
      .update(agendamentos)
      .set({ ativo: false, arquivadoEm: new Date() })
      .where(and(eq(agendamentos.automacaoId, automacaoId), eq(agendamentos.tecnico, true)))
  }

  async contarVmsDoPool(ids: string[], poolId: string) {
    return this.banco.conexao.$count(workers, and(inArray(workers.id, ids), eq(workers.poolId, poolId)))
  }

  async gravarFila(automacaoId: string, vmIds: string[]) {
    const { conexao } = this.banco
    await conexao.insert(filas).values({ automacaoId }).onConflictDoNothing()
    await conexao.delete(filasVms).where(eq(filasVms.filaId, automacaoId))
    if (vmIds.length > 0)
      await conexao.insert(filasVms).values(vmIds.map((workerId) => ({ filaId: automacaoId, workerId })))
  }

  async removerFila(automacaoId: string) {
    await this.banco.conexao.delete(filas).where(eq(filas.automacaoId, automacaoId))
  }

  private async existe(consulta: SQL) {
    const { rows } = await this.banco.conexao.execute<{ ok: boolean }>(sql`select exists(${consulta}) as ok`)
    return rows[0]?.ok ?? false
  }

  async listarSegredos(automacaoId: string) {
    const linhas = await this.banco.conexao
      .select({ id: automacoesSegredos.segredoId })
      .from(automacoesSegredos)
      .where(eq(automacoesSegredos.automacaoId, automacaoId))
    return linhas.map((linha) => linha.id)
  }

  /** Troca todos os vínculos pelos informados. */
  async substituirSegredos(automacaoId: string, segredoIds: string[]) {
    await this.banco.transacao(async () => {
      const { conexao } = this.banco
      await conexao.delete(automacoesSegredos).where(eq(automacoesSegredos.automacaoId, automacaoId))
      const vinculos = segredoIds.map((segredoId) => ({ automacaoId, segredoId }))
      if (vinculos.length > 0) await conexao.insert(automacoesSegredos).values(vinculos)
    })
  }

  /** Cadastro com os números que a tela mostra: execuções por situação, VMs e próxima execução. */
  private async consultarResumos(filtro: SQL) {
    const { rows } = await this.banco.conexao.execute<AutomacaoResumo & Record<string, unknown>>(sql`
      select a.id, a.nome, a.descricao, a.tipo, a.pool_id as "poolId", a.prioridade,
        a.repetir_interrompida as "repetirInterrompida",
        coalesce((select array_agg(v.worker_id::text) from filas_vms v where v.fila_id = a.id), '{}') as "vmIds", a.area_id as "areaId", a.processo_id as "processoId",
        a.origem_codigo as "origemCodigo", a.gitlab_url as "gitlabUrl", a.git_referencia as "gitReferencia",
        a.git_segredo_id as "gitSegredoId", a.pasta_local as "pastaLocal", a.diretorio, a.preparacao,
        a.comando, a.cancelamento_cooperativo as "cancelamentoCooperativo",
        a.mostrar_janela as "mostrarJanela", a.codigos_sem_retentativa as "codigosSemRetentativa", a.limite, a.tempo_limite_min as "tempoLimiteMin", a.retentativas,
        a.espera_retentativa_s as "esperaRetentativaS", a.ativo, ar.nome as area, p.nome as processo,
        ${contarExecucoes(sql`e.estado in ('pendente', 'em_execucao', 'cancelando')`)} as rodando,
        ${contarExecucoes(sql`e.estado in ('na_fila', 'aguardando_retentativa')`)} as "naFila",
        ${contarExecucoes(sql`e.estado = 'atrasada'`)} as atrasadas,
        ${contarExecucoes(sql`e.estado = 'em_execucao' and e.demorando_desde is not null`)} as demorando,
        (select count(*)::int from workers w where w.ativo and w.pool_id in (
          select g.pool_id from agendamentos g where g.automacao_id = a.id and g.arquivado_em is null)) as vms,
        (select count(*)::int from agendamentos g where g.automacao_id = a.id and g.ativo
          and g.arquivado_em is null and not g.tecnico) as "agendamentosAtivos",
        (select ${iso(sql`min(${PROXIMA_PREVISTA})`)} from agendamentos g where g.automacao_id = a.id and g.ativo
          and g.arquivado_em is null and a.ativo) as "proximaEm"
      from automacoes a join areas ar on ar.id = a.area_id join processos p on p.id = a.processo_id
      where ${filtro} order by a.nome`)
    return rows
  }
}
