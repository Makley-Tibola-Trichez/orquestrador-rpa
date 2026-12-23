import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'

if (existsSync('.env')) process.loadEnvFile('.env')

const lista = z
  .string()
  .default('')
  .transform((texto) =>
    texto
      .split(';')
      .map((parte) => parte.trim())
      .filter(Boolean),
  )

const leitura = z
  .object({
    ORQUESTRADOR_URL: z.url(),
    AUTH_URL: z.url(),
    WORKER_CLIENT_ID: z.string().min(1, 'Cadastre a VM na tela e copie o identificador'),
    WORKER_CLIENT_SECRET: z.string().min(1, 'Cadastre a VM na tela e copie o segredo'),
    WORKER_PASTAS: lista.refine((pastas) => pastas.length > 0, 'Informe ao menos uma pasta'),
    WORKER_EXECUTAVEIS: lista,
    WORKER_DADOS: z.string().default('./dados'),
  })
  .safeParse(process.env)

if (!leitura.success) {
  console.error(`Configuração inválida no .env do worker:\n${z.prettifyError(leitura.error)}`)
  process.exit(1)
}

export const env = {
  ...leitura.data,
  WORKER_PASTAS: leitura.data.WORKER_PASTAS.map((pasta) => resolve(pasta)),
  WORKER_DADOS: resolve(leitura.data.WORKER_DADOS),
}
