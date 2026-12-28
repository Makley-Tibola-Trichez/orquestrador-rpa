import { Inject, Injectable } from '@nestjs/common'
import { and, asc, eq, gt, inArray, max, sql } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { logs, tentativas } from '../../db/schema'

@Injectable()
export class LogsRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  listar(execucaoId: string, tentativaId: string, depoisDe: number, limite: number) {
    return this.banco.conexao
      .select({ sequencia: logs.sequencia, em: logs.em, nivel: logs.nivel, texto: logs.texto })
      .from(logs)
      .innerJoin(tentativas, eq(tentativas.id, logs.tentativaId))
      .where(
        and(
          eq(tentativas.execucaoId, execucaoId),
          eq(logs.tentativaId, tentativaId),
          gt(logs.sequencia, depoisDe),
        ),
      )
      .orderBy(asc(logs.sequencia))
      .limit(limite)
  }

  /** Linha repetida (reenviada depois de uma queda) é ignorada pela chave tentativa + sequência. */
  async inserir(linhas: Array<typeof logs.$inferInsert>) {
    await this.banco.conexao.insert(logs).values(linhas).onConflictDoNothing()
  }

  /** Última linha gravada de cada tentativa; -1 quando não há nenhuma. */
  async ultimasSequencias(tentativaIds: string[]): Promise<Record<string, number>> {
    if (tentativaIds.length === 0) return {}
    const gravadas = await this.banco.conexao
      .select({ id: logs.tentativaId, ate: max(logs.sequencia) })
      .from(logs)
      .where(inArray(logs.tentativaId, tentativaIds))
      .groupBy(logs.tentativaId)
    return Object.fromEntries(
      tentativaIds.map((id) => [id, gravadas.find((gravada) => gravada.id === id)?.ate ?? -1]),
    )
  }

  async apagarAntigos(dias: number) {
    await this.banco.conexao.execute(sql`delete from logs l using tentativas t
      where t.id = l.tentativa_id and t.encerrada_em < now() - ${dias} * interval '1 day'`)
  }
}
