import { z } from 'zod'
import {
  FUSO_PADRAO,
  fusoSchema,
  idSchema,
  nomeSchema,
  parametrosSchema,
  prioridadeSchema,
} from './comum.models'

export const TIPOS_AGENDAMENTO = ['cron', 'intervalo', 'unica', 'manual'] as const
export const tipoAgendamentoSchema = z.enum(TIPOS_AGENDAMENTO)
export type TipoAgendamento = z.infer<typeof tipoAgendamentoSchema>

export const sobreposicaoSchema = z.enum(['ignorar_nova', 'enfileirar', 'cancelar_anterior', 'simultanea'])
export const politicaPerdidasSchema = z.enum(['so_ultima', 'executar_todas', 'ignorar'])
export const acaoDiaBloqueadoSchema = z.enum(['pular', 'adiar'])

const dataHoraLocal = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Informe data e hora')

export const agendamentoEntradaSchema = z
  .object({
    nome: nomeSchema,
    automacaoId: idSchema,
    poolId: idSchema,
    tipo: tipoAgendamentoSchema,
    cron: z.string().trim().max(100).default(''),
    intervaloMin: z.coerce.number().int().min(0).max(527_040).default(0),
    /** Data e hora no fuso escolhido: a execução única ou o início do intervalo. */
    inicioLocal: z.union([z.literal(''), dataHoraLocal]).default(''),
    fuso: fusoSchema.default(FUSO_PADRAO),
    parametros: parametrosSchema.default({}),
    prioridade: prioridadeSchema,
    sobreposicao: sobreposicaoSchema.default('ignorar_nova'),
    politicaPerdidas: politicaPerdidasSchema.default('so_ultima'),
    /** Atraso máximo aceito antes de a execução ser descartada. */
    toleranciaMin: z.coerce.number().int().min(1).max(10_080).default(60),
    calendarioId: idSchema.nullable().default(null),
    acaoDiaBloqueado: acaoDiaBloqueadoSchema.default('pular'),
    /** Também pula quando o dia seguinte não é útil. */
    pularVespera: z.boolean().default(false),
    ativo: z.boolean().default(true),
  })
  .superRefine((a, ctx) => {
    const erro = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message })
    if (a.tipo === 'cron' && a.cron.split(/\s+/).length !== 5) erro('cron', 'Use os cinco campos do cron')
    if (a.tipo === 'intervalo' && a.intervaloMin < 1) erro('intervaloMin', 'Mínimo de 1 minuto')
    if (a.tipo === 'unica' && !a.inicioLocal) erro('inicioLocal', 'Informe data e hora')
  })
export type AgendamentoEntrada = z.infer<typeof agendamentoEntradaSchema>

export interface MetricasAgendamento {
  concluidas: number
  falhas: number
  mediaS: number | null
  medianaS: number | null
  economiaS: number
}

export interface Agendamento extends AgendamentoEntrada {
  id: string
  automacao: string
  pool: string
  proximaEm: string | null
  metricas: MetricasAgendamento
}

export interface PreviaExecucao {
  em: string
  dia: string
  situacao: 'executa' | 'pulada' | 'adiada'
  motivo?: string
  /** Execução já registrada para este horário, que pode ser pulada sozinha. */
  execucaoId?: string
  /** Dia inteiro pulado à mão, que pode ser desfeito. */
  puladaManualmente: boolean
}

export const pularDiaSchema = z.object({ dia: z.iso.date(), motivo: z.string().trim().max(200).default('') })
export const executarSchema = z.object({ parametros: parametrosSchema.optional() })
