import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { env } from './env'

export const db = drizzle(env.AUTH_DATABASE_URL, { casing: 'snake_case' })
// Caminho a partir de `apps/api`, que é quem inicia este serviço
export const migrar = () => migrate(db, { migrationsFolder: '../../packages/auth/drizzle' })
