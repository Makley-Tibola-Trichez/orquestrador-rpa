import { carregarEnv, chaveCifraSchema } from '@repo/servidor'
import { z } from 'zod'

export const env = carregarEnv(
  z.object({
    DATABASE_URL: z.string(),
    /** Banco do log das execuções. */
    MONGO_URL: z.string(),
    API_PORT: z.coerce.number().default(8080),
    WEB_URL: z.url(),
    /** Porta interna do serviço de autenticação, que só aceita conexões deste computador. */
    AUTH_PORT: z.coerce.number().default(3020),
    AUTH_CLIENT_ID: z.string().min(1),
    AUTH_CLIENT_SECRET: z.string().min(16),
    CHAVE_CIFRA: chaveCifraSchema,
  }),
)
