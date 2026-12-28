import { Inject, Injectable } from '@nestjs/common'
import type { OrigemExecucao } from '@repo/models'
import { and, asc, desc, eq, inArray, isNull, lte, ne, sql } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import {
  agendamentos,
  automacoes,
  automacoesSegredos,
  execucoes,
  pools,
  segredos,
  tentativas,
  variaveis,
  workers,
  workersVariaveis,
} from '../../db/schema'
import { AGUARDANDO } from './execucoes.regras'

/** Fila com item esperando e nada que a impeça de andar, a não ser falta de vaga. */
export interface FilaPronta {
  /** O mesmo da automação. */
  id: string
  agendamentoId: string
  poolId: string
  /** Itens ao mesmo tempo em cada VM, somando todas as filas do pool. */
  limitePorVm: number
  /** Itens ao mesmo tempo desta automação, somando todas as VMs. */
  limite: number | null
  /** VMs permitidas; vazio são todas as do pool. */
  vmIds: string[]
}

/** Consultas que alimentam a distribuição das execuções entre as VMs. */
@Injectable()
export class DespachoRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  /** Execuções que já podem rodar, na ordem em que devem ser atendidas. */
  listarFila(limite: number) {
    return this.banco.conexao
      .select({ execucao: execucoes, agendamento: agendamentos, automacao: automacoes, pool: pools })
      .from(execucoes)
      .innerJoin(agendamentos, eq(agendamentos.id, execucoes.agendamentoId))
      .innerJoin(automacoes, eq(automacoes.id, execucoes.automacaoId))
      .innerJoin(pools, eq(pools.id, execucoes.poolId))
      .where(
        and(
          inArray(execucoes.estado, AGUARDANDO),
          lte(execucoes.disponivelEm, new Date()),
          ne(execucoes.origem, 'fila'),
        ),
      )
      .orderBy(desc(execucoes.prioridade), asc(execucoes.previstoPara), asc(execucoes.criadaEm))
      .limit(limite)
  }

  async listarFilasProntas() {
    const { rows } = await this.banco.conexao.execute<FilaPronta & Record<string, unknown>>(sql`
      select a.id, g.id as "agendamentoId", a.pool_id as "poolId", p.limite_fila_por_vm as "limitePorVm", a.limite,
        coalesce((select array_agg(v.worker_id::text) from filas_vms v where v.fila_id = a.id), '{}') as "vmIds"
      from filas f join automacoes a on a.id = f.automacao_id
      join agendamentos g on g.automacao_id = a.id and g.tecnico
      join pools p on p.id = a.pool_id
      where a.tipo = 'fila' and a.ativo and a.comando <> '' and not f.pausada
        and not p.pausado and p.limite_fila_por_vm > 0
        and exists (select 1 from fila_itens i
          where i.fila_id = a.id and i.estado = 'disponivel' and i.disponivel_em <= now())`)
    return rows
  }

  listarVmsAtivas() {
    return this.banco.conexao.select().from(workers).where(eq(workers.ativo, true))
  }

  /** O que já ocupa vaga neste momento. */
  listarTentativasAbertas() {
    return this.banco.conexao
      .select({
        id: tentativas.id,
        origem: execucoes.origem,
        workerId: tentativas.workerId,
        automacaoId: execucoes.automacaoId,
        agendamentoId: execucoes.agendamentoId,
      })
      .from(tentativas)
      .innerJoin(execucoes, eq(execucoes.id, tentativas.execucaoId))
      .where(isNull(tentativas.encerradaEm))
  }

  /** De onde veio cada tentativa, inclusive as já encerradas. */
  async buscarOrigens(ids: string[]) {
    const linhas = await this.banco.conexao
      .select({ id: tentativas.id, origem: execucoes.origem })
      .from(tentativas)
      .innerJoin(execucoes, eq(execucoes.id, tentativas.execucaoId))
      .where(inArray(tentativas.id, ids))
    return new Map<string, OrigemExecucao>(linhas.map(({ id, origem }) => [id, origem]))
  }

  /** Automação com o token do GitLab, ainda cifrado. */
  async buscarAutomacao(id: string) {
    const [linha] = await this.banco.conexao
      .select({ automacao: automacoes, tokenCifrado: segredos.cifrado })
      .from(automacoes)
      .leftJoin(segredos, eq(segredos.id, automacoes.gitSegredoId))
      .where(eq(automacoes.id, id))
    return linha
  }

  listarVariaveis() {
    return this.banco.conexao.select().from(variaveis)
  }

  listarVariaveisDaVm(workerId: string) {
    return this.banco.conexao.select().from(workersVariaveis).where(eq(workersVariaveis.workerId, workerId))
  }

  listarSegredosCifrados(automacaoId: string) {
    return this.banco.conexao
      .select({ nome: segredos.nome, cifrado: segredos.cifrado })
      .from(automacoesSegredos)
      .innerJoin(segredos, eq(segredos.id, automacoesSegredos.segredoId))
      .where(eq(automacoesSegredos.automacaoId, automacaoId))
  }
}
