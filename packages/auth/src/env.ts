import { carregarEnv, chaveCifraSchema } from '@repo/servidor'
import { z } from 'zod'

export const env = carregarEnv(
  z.object({
    AUTH_DATABASE_URL: z.string(),
    AUTH_PORT: z.coerce.number().default(3020),
    WEB_URL: z.url(),
    AUTH_CLIENT_ID: z.string().min(1),
    AUTH_CLIENT_SECRET: z.string().min(16),
    CHAVE_CIFRA: chaveCifraSchema,
    USUARIO_INICIAL_NOME: z.string().default('Administrador'),
    USUARIO_INICIAL_EMAIL: z.email().transform((e) => e.toLowerCase()),
    USUARIO_INICIAL_SENHA: z.string().min(8),
  }),
)

/** Endereço público, atrás do gateway da API. Também identifica quem emitiu cada token. */
export const EMISSOR = `${env.WEB_URL}/auth`
