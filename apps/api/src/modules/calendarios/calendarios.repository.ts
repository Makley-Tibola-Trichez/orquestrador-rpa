import { Inject, Injectable } from '@nestjs/common'
import type { CalendarioEntrada } from '@repo/models'
import { eq } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { calendarios } from '../../db/schema'

@Injectable()
export class CalendariosRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  listar() {
    return this.banco.conexao.select().from(calendarios).orderBy(calendarios.nome)
  }

  async inserir(dados: CalendarioEntrada) {
    const [linha] = await this.banco.conexao.insert(calendarios).values(dados).returning()
    return linha
  }

  async atualizar(id: string, dados: CalendarioEntrada) {
    const [linha] = await this.banco.conexao
      .update(calendarios)
      .set(dados)
      .where(eq(calendarios.id, id))
      .returning()
    return linha
  }

  async remover(id: string) {
    await this.banco.conexao.delete(calendarios).where(eq(calendarios.id, id))
  }
}
