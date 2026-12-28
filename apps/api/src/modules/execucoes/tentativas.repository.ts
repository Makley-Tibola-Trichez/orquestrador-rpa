import { Inject, Injectable } from '@nestjs/common'
import { and, eq, getTableColumns, isNotNull, isNull, lt, sql } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { execucoes, tentativas, workers } from '../../db/schema'

export type LinhaTentativa = typeof tentativas.$inferSelect

/**
 * Cada entrega de uma execução a uma VM. A vida de uma tentativa aparece nas datas:
 * ofertada, autorizada (a VM aceitou), iniciada (o processo abriu) e encerrada.
 */
@Injectable()
export class TentativasRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  listarDaExecucao(execucaoId: string) {
    return this.banco.conexao
      .select({ ...getTableColumns(tentativas), vm: workers.nome })
      .from(tentativas)
      .innerJoin(workers, eq(workers.id, tentativas.workerId))
      .where(eq(tentativas.execucaoId, execucaoId))
      .orderBy(tentativas.numero)
  }

  async buscar(id: string) {
    const [tentativa] = await this.banco.conexao.select().from(tentativas).where(eq(tentativas.id, id))
    return tentativa
  }

  /** Só devolve a tentativa se ela for mesmo desta VM. */
  async buscarDaVm(id: string, workerId: string) {
    const [tentativa] = await this.banco.conexao
      .select()
      .from(tentativas)
      .where(and(eq(tentativas.id, id), eq(tentativas.workerId, workerId)))
    return tentativa
  }

  async buscarAberta(execucaoId: string) {
    const [tentativa] = await this.banco.conexao
      .select()
      .from(tentativas)
      .where(and(eq(tentativas.execucaoId, execucaoId), isNull(tentativas.encerradaEm)))
    return tentativa
  }

  listarAbertasDaVm(workerId: string) {
    return this.banco.conexao
      .select({ tentativa: tentativas, estado: execucoes.estado })
      .from(tentativas)
      .innerJoin(execucoes, eq(execucoes.id, tentativas.execucaoId))
      .where(and(eq(tentativas.workerId, workerId), isNull(tentativas.encerradaEm)))
  }

  /** Ofertas que a VM não aceitou dentro do prazo. */
  listarOfertasVencidas(segundos: number) {
    return this.banco.conexao
      .select({ id: tentativas.id, execucaoId: tentativas.execucaoId })
      .from(tentativas)
      .where(
        and(
          isNull(tentativas.encerradaEm),
          isNull(tentativas.autorizadaEm),
          lt(tentativas.ofertadaEm, sql`now() - ${segundos} * interval '1 second'`),
        ),
      )
  }

  /** Tentativas em VMs que não dão sinal desde o instante informado. */
  listarSemContato(desde: Date) {
    return this.banco.conexao
      .select({ id: tentativas.id })
      .from(tentativas)
      .innerJoin(workers, eq(workers.id, tentativas.workerId))
      .where(
        and(
          isNull(tentativas.encerradaEm),
          isNotNull(tentativas.autorizadaEm),
          lt(workers.ultimoSinalEm, desde),
        ),
      )
  }

  /** Duração em segundos da última tentativa da execução. */
  async duracaoDaUltima(execucaoId: string) {
    const [linha] = await this.banco.conexao
      .select({
        s: sql<number>`extract(epoch from ${tentativas.encerradaEm} - ${tentativas.iniciadaEm})::float8`,
      })
      .from(tentativas)
      .where(eq(tentativas.execucaoId, execucaoId))
      .orderBy(sql`${tentativas.numero} desc`)
      .limit(1)
    return Math.max(0, linha?.s ?? 0)
  }

  async inserir(dados: typeof tentativas.$inferInsert) {
    const [tentativa] = await this.banco.conexao.insert(tentativas).values(dados).returning()
    return tentativa
  }

  /** Marca que a VM aceitou. Devolve `undefined` se não for dela ou se já estava autorizada. */
  async autorizar(id: string, workerId: string) {
    const [tentativa] = await this.banco.conexao
      .update(tentativas)
      .set({ autorizadaEm: new Date() })
      .where(and(eq(tentativas.id, id), eq(tentativas.workerId, workerId), isNull(tentativas.autorizadaEm)))
      .returning()
    return tentativa
  }

  /** O início só é gravado uma vez, mesmo que a VM repita a mensagem. */
  async marcarInicio(id: string, pid: number | null, iniciadaEm: Date) {
    await this.banco.conexao
      .update(tentativas)
      .set({ pid, iniciadaEm })
      .where(and(eq(tentativas.id, id), isNull(tentativas.iniciadaEm)))
  }

  async atualizar(id: string, dados: Partial<LinhaTentativa>) {
    await this.banco.conexao.update(tentativas).set(dados).where(eq(tentativas.id, id))
  }

  async remover(id: string) {
    await this.banco.conexao.delete(tentativas).where(eq(tentativas.id, id))
  }
}
