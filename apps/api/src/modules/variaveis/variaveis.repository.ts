import { Inject, Injectable } from '@nestjs/common'
import type { VariavelEntrada } from '@repo/models'
import { eq } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { variaveis } from '../../db/schema'

@Injectable()
export class VariaveisRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  listar() {
    return this.banco.conexao.select().from(variaveis).orderBy(variaveis.nome)
  }

  /** Cria ou troca o valor da variável com este nome. */
  async gravar(dados: VariavelEntrada) {
    const [variavel] = await this.banco.conexao
      .insert(variaveis)
      .values(dados)
      .onConflictDoUpdate({ target: variaveis.nome, set: { valor: dados.valor } })
      .returning()
    return variavel
  }

  async remover(id: string) {
    await this.banco.conexao.delete(variaveis).where(eq(variaveis.id, id))
  }
}
