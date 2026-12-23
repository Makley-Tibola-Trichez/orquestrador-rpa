import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { env } from './env'

export const db = drizzle(env.AUTH_DATABASE_URL, { casing: 'snake_case' })
export const migrar = () => migrate(db, { migrationsFolder: './drizzle' })
