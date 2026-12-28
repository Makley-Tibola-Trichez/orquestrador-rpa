import { Inject, Injectable } from '@nestjs/common'
import type { TipoEvento } from '@repo/models'
import { and, eq, lte, sql } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { alertas, entregas, eventos } from '../../db/schema'

type LinhaAlerta = typeof alertas.$inferSelect
type LinhaEntrega = typeof entregas.$inferSelect

@Injectable()
export class AlertasRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  /** O endereço do webhook costuma conter um segredo: não sai do banco para a tela. */
  async listar() {
    const { rows } = await this.banco.conexao.execute(sql`select a.id, a.nome, a.eventos, a.ativo,
      (select e.erro from entregas e where e.alerta_id = a.id order by e.em desc limit 1) as "ultimaFalha"
      from alertas a order by a.nome`)
    return rows
  }

  async inserir(dados: typeof alertas.$inferInsert) {
    await this.banco.conexao.insert(alertas).values(dados)
  }

  async atualizar(id: string, dados: Partial<LinhaAlerta>) {
    await this.banco.conexao.update(alertas).set(dados).where(eq(alertas.id, id))
  }

  async remover(id: string) {
    await this.banco.conexao.delete(alertas).where(eq(alertas.id, id))
  }

  /** Uma entrega para cada alerta ativo que acompanha este tipo de evento. */
  async criarEntregas(eventoId: string, tipo: TipoEvento) {
    const interessados = await this.banco.conexao
      .select({ alertaId: alertas.id })
      .from(alertas)
      .where(and(eq(alertas.ativo, true), sql`${tipo} = any(${alertas.eventos})`))
    if (interessados.length === 0) return
    await this.banco.conexao
      .insert(entregas)
      .values(interessados.map(({ alertaId }) => ({ alertaId, eventoId })))
  }

  listarEntregasPendentes(limite: number) {
    return this.banco.conexao
      .select({
        id: entregas.id,
        envios: entregas.tentativas,
        urlCifrada: alertas.urlCifrada,
        titulo: eventos.titulo,
        execucaoId: eventos.execucaoId,
      })
      .from(entregas)
      .innerJoin(alertas, eq(alertas.id, entregas.alertaId))
      .innerJoin(eventos, eq(eventos.id, entregas.eventoId))
      .where(lte(entregas.proximaEm, new Date()))
      .limit(limite)
  }

  async atualizarEntrega(id: string, dados: Partial<LinhaEntrega>) {
    await this.banco.conexao.update(entregas).set(dados).where(eq(entregas.id, id))
  }
}
