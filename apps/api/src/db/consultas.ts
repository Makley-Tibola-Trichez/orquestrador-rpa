import { type SQL, sql } from 'drizzle-orm'

/**
 * Próxima execução de um agendamento (`g`) que realmente vai rodar: a primeira registrada que não foi
 * pulada. Sem nenhuma registrada, vale a data calculada pela regra.
 */
export const PROXIMA_PREVISTA: SQL = sql`coalesce((select min(px.previsto_para) from execucoes px
  where px.agendamento_id = g.id and px.origem = 'agendada' and px.estado = 'agendada'), g.proxima_em)`
