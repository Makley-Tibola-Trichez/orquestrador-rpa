import { Inject, Injectable } from '@nestjs/common'
import { and, eq, gt, lt } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { sessoes } from '../../db/schema'

@Injectable()
export class SessaoRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  async buscarValida(tokenHash: string) {
    const [sessao] = await this.banco.conexao
      .select()
      .from(sessoes)
      .where(and(eq(sessoes.tokenHash, tokenHash), gt(sessoes.expiraEm, new Date())))
    return sessao
  }

  async inserir(dados: typeof sessoes.$inferInsert) {
    await this.banco.conexao.insert(sessoes).values(dados)
  }

  async remover(tokenHash: string) {
    await this.banco.conexao.delete(sessoes).where(eq(sessoes.tokenHash, tokenHash))
  }

  async removerDoUsuario(usuarioId: string) {
    await this.banco.conexao.delete(sessoes).where(eq(sessoes.usuarioId, usuarioId))
  }

  async removerVencidas() {
    await this.banco.conexao.delete(sessoes).where(lt(sessoes.expiraEm, new Date()))
  }
}
