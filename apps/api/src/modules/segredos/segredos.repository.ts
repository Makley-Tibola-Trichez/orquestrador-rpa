import { Inject, Injectable } from '@nestjs/common'
import { eq } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { segredos } from '../../db/schema'

/** O valor cifrado fica de fora: nenhuma consulta daqui o devolve. */
const PUBLICO = { id: segredos.id, nome: segredos.nome, atualizadoEm: segredos.atualizadoEm }

@Injectable()
export class SegredosRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  listar() {
    return this.banco.conexao.select(PUBLICO).from(segredos).orderBy(segredos.nome)
  }

  /** Cria ou troca o valor do segredo com este nome. */
  async gravar(nome: string, cifrado: string) {
    const [segredo] = await this.banco.conexao
      .insert(segredos)
      .values({ nome, cifrado })
      .onConflictDoUpdate({ target: segredos.nome, set: { cifrado, atualizadoEm: new Date() } })
      .returning(PUBLICO)
    return segredo
  }

  async remover(id: string) {
    const [segredo] = await this.banco.conexao.delete(segredos).where(eq(segredos.id, id)).returning(PUBLICO)
    return segredo
  }
}
