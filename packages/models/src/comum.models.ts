import { z } from 'zod'
import { pt } from 'zod/locales'

// Mensagens padrão de validação em português, na tela e na API
z.config(pt())

export const idSchema = z.uuid('Escolha uma opção')
export const nomeSchema = z.string().trim().min(1, 'Informe o nome').max(120)
export const textoOpcionalSchema = z.string().trim().max(1000).default('')

export const paginacaoSchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(200).default(20),
})

export interface Pagina<T> {
  itens: T[]
  total: number
  pagina: number
  porPagina: number
}

/** Formato único de erro da API. */
export interface ApiErro {
  error: { code: string; message: string; details?: Record<string, string> }
}

export const fusoSchema = z.string().refine((fuso) => {
  try {
    return Boolean(new Intl.DateTimeFormat('pt-BR', { timeZone: fuso }))
  } catch {
    return false
  }
}, 'Fuso inválido')

export const FUSO_PADRAO = 'America/Sao_Paulo'
/** Quem pega a próxima vaga quando todas estão ocupadas: o maior número sai primeiro. */
export const prioridadeSchema = z.coerce.number().int().min(-100).max(100).default(0)

/** Parâmetros livres entregues à automação em um arquivo JSON. */
export const parametrosSchema = z.record(z.string(), z.unknown())
export type Parametros = z.infer<typeof parametrosSchema>
