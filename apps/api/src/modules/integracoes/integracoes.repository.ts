import { Inject, Injectable } from '@nestjs/common'
import type { IntegracaoEntrada } from '@repo/models'
import { and, eq, getTableColumns, type SQL, sql } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { integracoes, integracoesFilas } from '../../db/schema'

type Cadastro = Omit<IntegracaoEntrada, 'filaIds'>

@Injectable()
export class IntegracoesRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  listar() {
    return this.consultar()
  }

  async buscar(id: string) {
    const [integracao] = await this.consultar(eq(integracoes.id, id))
    return integracao
  }

  async buscarAtivaPorCliente(clientId: string) {
    const [integracao] = await this.consultar(
      and(eq(integracoes.clientId, clientId), eq(integracoes.ativo, true)),
    )
    return integracao
  }

  async inserir(dados: Cadastro & { clientId: string }) {
    const [integracao] = await this.banco.conexao.insert(integracoes).values(dados).returning()
    return integracao
  }

  async atualizar(id: string, dados: Cadastro) {
    const [integracao] = await this.banco.conexao
      .update(integracoes)
      .set(dados)
      .where(eq(integracoes.id, id))
      .returning()
    return integracao
  }

  async substituirFilas(integracaoId: string, filaIds: string[]) {
    const { conexao } = this.banco
    await conexao.delete(integracoesFilas).where(eq(integracoesFilas.integracaoId, integracaoId))
    if (filaIds.length > 0)
      await conexao.insert(integracoesFilas).values(filaIds.map((filaId) => ({ integracaoId, filaId })))
  }

  async remover(id: string) {
    await this.banco.conexao.delete(integracoes).where(eq(integracoes.id, id))
  }

  private consultar(filtro?: SQL) {
    return this.banco.conexao
      .select({
        ...getTableColumns(integracoes),
        filaIds: sql<string[]>`coalesce((select array_agg(x.fila_id::text) from integracoes_filas x
          where x.integracao_id = integracoes.id), '{}')`,
      })
      .from(integracoes)
      .where(filtro)
      .orderBy(integracoes.nome)
  }
}
