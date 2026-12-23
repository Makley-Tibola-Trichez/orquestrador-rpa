import { carregarEnv, chaveCifraSchema } from '@repo/servidor'
import { z } from 'zod'

export const env = carregarEnv(
  z.object({
    DATABASE_URL: z.string(),
    API_PORT: z.coerce.number().default(3010),
    WEB_URL: z.url(),
    AUTH_URL: z.url(),
    AUTH_CLIENT_ID: z.string().min(1),
    AUTH_CLIENT_SECRET: z.string().min(16),
    CHAVE_CIFRA: chaveCifraSchema,
  }),
)
