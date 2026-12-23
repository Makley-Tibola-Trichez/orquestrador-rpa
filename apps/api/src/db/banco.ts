import { type SQL, sql, type SQLWrapper } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { env } from '../env'
import { auditoria } from './schema'

export const db = drizzle(env.DATABASE_URL, { casing: 'snake_case' })
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
export type Conexao = typeof db | Tx

export const migrar = () => migrate(db, { migrationsFolder: './drizzle' })

/** Instante em ISO 8601 dentro de SQL escrito à mão. */
export const iso = (valor: SQLWrapper): SQL<string | null> =>
  sql`to_char(${valor} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`

export const auditar = (autor: string, acao: string, alvo: string) =>
  db.insert(auditoria).values({ autor, acao, alvo })
