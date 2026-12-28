import { z } from 'zod'
import { idSchema, paginacaoSchema, type Parametros } from './comum.models'

export const ESTADOS_ATIVOS = [
  'agendada',
  'na_fila',
  'atrasada',
  'aguardando_retentativa',
  'pendente',
  'em_execucao',
  'cancelando',
] as const
export const ESTADOS_FINAIS = [
  'concluida',
  'falhou',
  'tempo_esgotado',
  'cancelada',
  'interrompida',
  'ignorada',
] as const
export const estadoExecucaoSchema = z.enum([...ESTADOS_ATIVOS, ...ESTADOS_FINAIS])
export type EstadoExecucao = z.infer<typeof estadoExecucaoSchema>

export const ehFinal = (estado: EstadoExecucao) => (ESTADOS_FINAIS as readonly string[]).includes(estado)

export const filtroExecucoesSchema = paginacaoSchema.extend({
  /** `proximas` são as já registradas para o futuro; o resto é `historico`. */
  periodo: z.enum(['proximas', 'historico']).default('historico'),
  estado: estadoExecucaoSchema.optional(),
  automacaoId: idSchema.optional(),
  agendamentoId: idSchema.optional(),
  poolId: idSchema.optional(),
  /** `fila` são as dos itens; `comum`, as agendadas e sob demanda. */
  origem: z.enum(['comum', 'fila']).optional(),
})
export type FiltroExecucoes = z.infer<typeof filtroExecucoesSchema>

export type OrigemExecucao = 'agendada' | 'manual' | 'fila'

export interface Execucao {
  id: string
  automacaoId: string
  automacao: string
  agendamentoId: string
  agendamento: string
  pool: string
  vm: string | null
  origem: OrigemExecucao
  /** Item que esta execução trata, quando a automação é do tipo fila. */
  itemId: string | null
  estado: EstadoExecucao
  motivo: string | null
  previstoPara: string
  iniciadaEm: string | null
  encerradaEm: string | null
  tentativaAtual: number
  fase: string | null
  progresso: number | null
  itens: number | null
  criadaPor: string | null
  /** Horário original, quando foi adiada para o próximo dia útil. */
  adiadaDe: string | null
}

export interface Tentativa {
  id: string
  numero: number
  vm: string
  pid: number | null
  iniciadaEm: string | null
  encerradaEm: string | null
  codigoSaida: number | null
  resultado: string | null
  /** Versão do código que rodou; nulo quando o código vem de uma pasta. */
  commit: string | null
}

export interface Transicao {
  de: EstadoExecucao | null
  para: EstadoExecucao
  motivo: string | null
  autor: string
  em: string
}

export interface ExecucaoDetalhe extends Execucao {
  parametros: Parametros
  tentativas: Tentativa[]
  transicoes: Transicao[]
}

export const pularExecucaoSchema = z.object({ motivo: z.string().trim().max(200).default('') })

export const filtroLogsSchema = z.object({
  tentativaId: idSchema,
  depoisDe: z.coerce.number().int().min(-1).default(-1),
  limite: z.coerce.number().int().min(1).max(5000).default(2000),
})
export interface LinhaLog {
  sequencia: number
  em: string
  nivel: 'info' | 'erro' | 'sistema'
  texto: string
}

export interface Painel {
  rodando: number
  naFila: number
  atrasadas: number
  demorando: number
  vmsOnline: number
  vmsTotal: number
  concluidas30d: number
  falhas30d: number
  economia30dS: number
  porDia: Array<{ dia: string; concluidas: number; falhas: number }>
  proximas: Array<{
    agendamentoId: string
    agendamento: string
    automacaoId: string
    automacao: string
    em: string
  }>
  problemas: Evento[]
}

export const TIPOS_EVENTO = [
  'execucao_falhou',
  'execucao_interrompida',
  'execucao_ignorada',
  'execucao_demorando',
  'vm_offline',
  'vm_online',
  'fila_pausada',
  'fila_com_erros',
] as const
export const tipoEventoSchema = z.enum(TIPOS_EVENTO)
export type TipoEvento = z.infer<typeof tipoEventoSchema>
export interface Evento {
  id: string
  tipo: TipoEvento
  titulo: string
  execucaoId: string | null
  em: string
}

export const alertaEntradaSchema = z.object({
  nome: z.string().trim().min(1, 'Informe o nome').max(120),
  /** Webhook que recebe `{ "text": "..." }` (Slack, Teams, Google Chat e semelhantes). */
  url: z.union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Informe um link http(s)' })]),
  eventos: z.array(tipoEventoSchema).min(1, 'Escolha ao menos um evento'),
  ativo: z.boolean().default(true),
})
export type AlertaEntrada = z.infer<typeof alertaEntradaSchema>
export type Alerta = Omit<AlertaEntrada, 'url'> & { id: string; ultimaFalha: string | null }
