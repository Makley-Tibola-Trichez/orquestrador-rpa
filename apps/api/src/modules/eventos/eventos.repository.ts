import { Inject, Injectable } from '@nestjs/common'
import type { TipoEvento } from '@repo/models'
import { desc, inArray, lt, sql } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { eventos } from '../../db/schema'

@Injectable()
export class EventosRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  async listar(pagina: number, porPagina: number) {
    const [itens, total] = await Promise.all([
      this.banco.conexao
        .select()
        .from(eventos)
        .orderBy(desc(eventos.em))
        .limit(porPagina)
        .offset((pagina - 1) * porPagina),
      this.banco.conexao.$count(eventos),
    ])
    return { itens, total }
  }

  listarUltimos(tipos: TipoEvento[], limite: number) {
    return this.banco.conexao
      .select()
      .from(eventos)
      .where(inArray(eventos.tipo, tipos))
      .orderBy(desc(eventos.em))
      .limit(limite)
  }

  async inserir(dados: typeof eventos.$inferInsert) {
    const [evento] = await this.banco.conexao.insert(eventos).values(dados).returning()
    return evento
  }

  async apagarAntigos(dias: number) {
    await this.banco.conexao.delete(eventos).where(lt(eventos.em, sql`now() - ${dias} * interval '1 day'`))
  }
}
