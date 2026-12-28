import { Inject, Injectable } from '@nestjs/common'
import type { AutomacaoEntrada, AutomacaoResumo } from '@repo/models'
import { eq, type SQL, sql } from 'drizzle-orm'
import { iso } from '../../db/banco'
import { BancoService } from '../../db/banco.service'
import { PROXIMA_PREVISTA } from '../../db/consultas'
import { automacoes, automacoesSegredos } from '../../db/schema'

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

  async inserir(dados: AutomacaoEntrada) {
    const [linha] = await this.banco.conexao.insert(automacoes).values(dados).returning()
    return linha
  }

  async atualizar(id: string, dados: AutomacaoEntrada) {
    const [linha] = await this.banco.conexao
      .update(automacoes)
      .set(dados)
      .where(eq(automacoes.id, id))
      .returning()
    return linha
  }

  async remover(id: string) {
    await this.banco.conexao.delete(automacoes).where(eq(automacoes.id, id))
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
      select a.id, a.nome, a.descricao, a.area_id as "areaId", a.processo_id as "processoId",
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
          and g.arquivado_em is null) as "agendamentosAtivos",
        (select ${iso(sql`min(${PROXIMA_PREVISTA})`)} from agendamentos g where g.automacao_id = a.id and g.ativo
          and g.arquivado_em is null and a.ativo) as "proximaEm"
      from automacoes a join areas ar on ar.id = a.area_id join processos p on p.id = a.processo_id
      where ${filtro} order by a.nome`)
    return rows
  }
}
