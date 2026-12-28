import { Inject, Injectable } from '@nestjs/common'
import type { ProcessoEntrada } from '@repo/models'
import { eq } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { processos } from '../../db/schema'

@Injectable()
export class ProcessosRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  listar() {
    return this.banco.conexao.select().from(processos).orderBy(processos.nome)
  }

  async inserir(dados: ProcessoEntrada) {
    const [linha] = await this.banco.conexao.insert(processos).values(dados).returning()
    return linha
  }

  async atualizar(id: string, dados: ProcessoEntrada) {
    const [linha] = await this.banco.conexao
      .update(processos)
      .set(dados)
      .where(eq(processos.id, id))
      .returning()
    return linha
  }

  async remover(id: string) {
    await this.banco.conexao.delete(processos).where(eq(processos.id, id))
  }
}
