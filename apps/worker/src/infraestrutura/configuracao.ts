import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'

if (existsSync('.env')) process.loadEnvFile('.env')

/**
 * Só o necessário para a VM se identificar. Automações, comandos, repositórios e segredos são configurados
 * na tela e chegam junto com cada execução.
 */
const leitura = z
  .object({
    ORQUESTRADOR_URL: z.url(),
    AUTH_URL: z.url(),
    WORKER_CLIENT_ID: z.string().min(1, 'Cadastre a VM na tela e copie o identificador'),
    WORKER_CLIENT_SECRET: z.string().min(1, 'Cadastre a VM na tela e copie o segredo'),
    WORKER_DADOS: z.string().default('./dados'),
  })
  .safeParse(process.env)

if (!leitura.success) {
  console.error(`Configuração inválida no .env do worker:\n${z.prettifyError(leitura.error)}`)
  process.exit(1)
}

export const configuracao = { ...leitura.data, WORKER_DADOS: resolve(leitura.data.WORKER_DADOS) }
export type Configuracao = typeof configuracao
