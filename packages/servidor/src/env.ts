import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'

/** Lê o `.env` da raiz do repositório (se existir) e valida com o schema informado. */
export const carregarEnv = <T extends z.ZodType>(schema: T): z.output<T> => {
  const arquivo = [resolve('.env'), resolve('../../.env')].find((caminho) => existsSync(caminho))
  if (arquivo) process.loadEnvFile(arquivo)
  const resultado = schema.safeParse(process.env)
  if (!resultado.success) throw new Error(`Configuração inválida:\n${z.prettifyError(resultado.error)}`)
  return resultado.data
}

export const chaveCifraSchema = z
  .string()
  .transform((texto) => Buffer.from(texto, 'base64'))
  .refine((chave) => chave.length === 32, 'CHAVE_CIFRA precisa ter 32 bytes em base64')
