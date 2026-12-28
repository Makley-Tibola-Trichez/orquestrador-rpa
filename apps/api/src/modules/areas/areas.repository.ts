import { Inject, Injectable } from '@nestjs/common'
import type { AreaEntrada } from '@repo/models'
import { eq } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { areas } from '../../db/schema'

@Injectable()
export class AreasRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  listar() {
    return this.banco.conexao.select().from(areas).orderBy(areas.nome)
  }

  async inserir(dados: AreaEntrada) {
    const [linha] = await this.banco.conexao.insert(areas).values(dados).returning()
    return linha
  }

  async atualizar(id: string, dados: AreaEntrada) {
    const [linha] = await this.banco.conexao.update(areas).set(dados).where(eq(areas.id, id)).returning()
    return linha
  }

  async remover(id: string) {
    await this.banco.conexao.delete(areas).where(eq(areas.id, id))
  }
}
