import { z } from 'zod'
import { idSchema, nomeSchema, paginacaoSchema, parametrosSchema, prioridadeSchema } from './comum.models'

/**
 * Vida de um item: `recebido` (gravado, a caminho pelo Kafka), `disponivel` (esperando vaga) e
 * `em_andamento` (com uma VM). Em `em_revisao` não dá para saber se a ação foi feita: uma pessoa decide.
 */
export const ESTADOS_ITEM = [
  'recebido',
  'disponivel',
  'em_andamento',
  'em_revisao',
  'falhou',
  'concluido',
  'cancelado',
] as const
export const estadoItemSchema = z.enum(ESTADOS_ITEM)
export type EstadoItem = z.infer<typeof estadoItemSchema>

export const MAX_ITENS_POR_PEDIDO = 500
/** Tamanho de `dados` em JSON. */
export const MAX_BYTES_ITEM = 64 * 1024

export const itemEntradaSchema = z.object({
  /** Identifica o item para sempre nesta fila: repetir o envio não cria outro. */
  referencia: z
    .string()
    .trim()
    .min(1, 'Informe a referência')
    .max(200)
    .regex(/^\P{Cc}*$/u, 'Não use quebras de linha nem caracteres de controle'),
  /** Sem valor, usa a prioridade da automação. */
  prioridade: prioridadeSchema.unwrap().optional(),
  dados: parametrosSchema.default({}),
})
export type ItemEntrada = z.infer<typeof itemEntradaSchema>

/** Um item ou vários de uma vez, em `itens`. */
export const registroItensSchema = z.union([
  z.object({ itens: z.array(itemEntradaSchema).min(1).max(MAX_ITENS_POR_PEDIDO) }),
  itemEntradaSchema.transform((item) => ({ itens: [item] })),
])
export type RegistroItens = z.output<typeof registroItensSchema>

export interface ItemRegistrado {
  id: string
  referencia: string
  estado: EstadoItem
  /** A referência já existia: nada foi criado. */
  repetido: boolean
}

export interface Fila {
  /** O mesmo ID da automação: cada automação do tipo fila tem uma. */
  id: string
  nome: string
  pool: string
  ativo: boolean
  pausada: boolean
  motivoPausa: string | null
  contagem: Record<EstadoItem, number>
  /** Desde quando espera o item disponível mais antigo. */
  maisAntigoEm: string | null
  /** Por que nenhum item vai começar, se for o caso. */
  impedimento: string | null
}

export const filtroItensSchema = paginacaoSchema.extend({
  estado: estadoItemSchema.optional(),
  referencia: z.string().trim().max(200).optional(),
})
export type FiltroItens = z.infer<typeof filtroItensSchema>

export interface ItemFila {
  id: string
  referencia: string
  estado: EstadoItem
  motivo: string | null
  prioridade: number
  tentativas: number
  execucaoId: string | null
  autor: string
  criadoEm: string
  disponivelEm: string
  encerradoEm: string | null
}

export interface PassoDoItem {
  de: EstadoItem | null
  para: EstadoItem
  motivo: string | null
  autor: string
  execucaoId: string | null
  em: string
}

export interface ItemDetalhe extends ItemFila {
  /** Nulo depois que o conteúdo foi apagado pela retenção. */
  dados: Record<string, unknown> | null
  historico: PassoDoItem[]
}

/** Reabrir, concluir ou cancelar um item à mão. */
export const decisaoItemSchema = z.object({ motivo: z.string().trim().max(500).default('') })

export const integracaoEntradaSchema = z.object({
  nome: nomeSchema,
  /** Filas em que este sistema pode registrar itens. */
  filaIds: z.array(idSchema).max(500).default([]),
  ativo: z.boolean().default(true),
})
export type IntegracaoEntrada = z.infer<typeof integracaoEntradaSchema>
export type Integracao = IntegracaoEntrada & { id: string; clientId: string }
/** O segredo só aparece na criação e na troca. */
export interface CredencialIntegracao {
  id: string
  clientId: string
  clientSecret: string
  /** Endereço base do servidor, para o token e o registro de itens. */
  orquestradorUrl: string
}
