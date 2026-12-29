import { Inject, Injectable } from '@nestjs/common'
import { and, count, eq, getTableColumns, isNull, lt } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { pools, tentativas, workers, workersVariaveis } from '../../db/schema'

export type LinhaVm = typeof workers.$inferSelect

/** Colunas que a tela pode ver: sem a credencial e sem o controle interno de avisos. */
const { clientId: _clientId, offlineAvisado: _offlineAvisado, ...PUBLICO } = getTableColumns(workers)

@Injectable()
export class WorkersRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  listar() {
    return this.banco.conexao
      .select({ vm: PUBLICO, pool: pools.nome })
      .from(workers)
      .innerJoin(pools, eq(pools.id, workers.poolId))
      .orderBy(workers.nome)
  }

  /** Quantas tentativas cada VM tem em andamento. */
  async contarRodando() {
    const linhas = await this.banco.conexao
      .select({ id: tentativas.workerId, total: count() })
      .from(tentativas)
      .where(isNull(tentativas.encerradaEm))
      .groupBy(tentativas.workerId)
    return new Map(linhas.map(({ id, total }) => [id, total]))
  }

  async buscar(id: string) {
    const [vm] = await this.banco.conexao.select().from(workers).where(eq(workers.id, id))
    return vm
  }

  async travar(id: string) {
    const [vm] = await this.banco
      .exigirTransacao()
      .select()
      .from(workers)
      .where(eq(workers.id, id))
      .for('update')
    return vm
  }

  async buscarAtivaPorCliente(clientId: string) {
    const [vm] = await this.banco.conexao
      .select()
      .from(workers)
      .where(and(eq(workers.clientId, clientId), eq(workers.ativo, true)))
    return vm
  }

  async temHistorico(id: string) {
    return (await this.banco.conexao.$count(tentativas, eq(tentativas.workerId, id))) > 0
  }

  async inserir(dados: typeof workers.$inferInsert) {
    const [vm] = await this.banco.conexao.insert(workers).values(dados).returning()
    return vm
  }

  async atualizar(id: string, dados: Partial<LinhaVm>) {
    const [vm] = await this.banco.conexao
      .update(workers)
      .set(dados)
      .where(eq(workers.id, id))
      .returning({ id: workers.id })
    return vm
  }

  async remover(id: string) {
    await this.banco.conexao.delete(workers).where(eq(workers.id, id))
  }

  listarVariaveis(id: string) {
    return this.banco.conexao
      .select()
      .from(workersVariaveis)
      .where(eq(workersVariaveis.workerId, id))
      .orderBy(workersVariaveis.nome)
  }

  /** Troca todas pelas informadas. */
  async substituirVariaveis(
    id: string,
    novas: Array<Omit<typeof workersVariaveis.$inferInsert, 'workerId'>>,
  ) {
    const { conexao } = this.banco
    await conexao.delete(workersVariaveis).where(eq(workersVariaveis.workerId, id))
    if (novas.length > 0)
      await conexao.insert(workersVariaveis).values(novas.map((nova) => ({ ...nova, workerId: id })))
  }

  /** VMs que sumiram desde o instante informado, marcadas para o aviso sair uma vez só. */
  marcarSumidas(semSinalDesde: Date) {
    return this.banco.conexao
      .update(workers)
      .set({ offlineAvisado: true })
      .where(
        and(
          eq(workers.ativo, true),
          eq(workers.offlineAvisado, false),
          lt(workers.ultimoSinalEm, semSinalDesde),
        ),
      )
      .returning({ id: workers.id, nome: workers.nome })
  }
}
