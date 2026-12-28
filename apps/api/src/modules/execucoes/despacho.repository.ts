import { Inject, Injectable } from '@nestjs/common'
import { and, asc, desc, eq, inArray, isNull, lte } from 'drizzle-orm'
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
} from '../../db/schema'
import { AGUARDANDO } from './execucoes.regras'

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
      .where(and(inArray(execucoes.estado, AGUARDANDO), lte(execucoes.disponivelEm, new Date())))
      .orderBy(desc(execucoes.prioridade), asc(execucoes.previstoPara), asc(execucoes.criadaEm))
      .limit(limite)
  }

  listarVmsAtivas() {
    return this.banco.conexao.select().from(workers).where(eq(workers.ativo, true))
  }

  /** O que já ocupa vaga neste momento. */
  listarTentativasAbertas() {
    return this.banco.conexao
      .select({
        id: tentativas.id,
        workerId: tentativas.workerId,
        automacaoId: execucoes.automacaoId,
        agendamentoId: execucoes.agendamentoId,
      })
      .from(tentativas)
      .innerJoin(execucoes, eq(execucoes.id, tentativas.execucaoId))
      .where(isNull(tentativas.encerradaEm))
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

  listarSegredosCifrados(automacaoId: string) {
    return this.banco.conexao
      .select({ nome: segredos.nome, cifrado: segredos.cifrado })
      .from(automacoesSegredos)
      .innerJoin(segredos, eq(segredos.id, automacoesSegredos.segredoId))
      .where(eq(automacoesSegredos.automacaoId, automacaoId))
  }
}
