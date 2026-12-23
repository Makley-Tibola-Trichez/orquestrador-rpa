import { z } from 'zod'

/** O que o worker entrega ao executor, pela entrada padrão: os segredos nunca vão para o disco. */
export const tarefaSchema = z.object({
  pasta: z.string(),
  executavel: z.string(),
  argumentos: z.array(z.string()),
  diretorio: z.string(),
  ambiente: z.record(z.string(), z.string()),
  tempoLimiteS: z.number(),
  cooperativo: z.boolean(),
  mostrarJanela: z.boolean(),
  ocultar: z.array(z.string()),
})
export type Tarefa = z.infer<typeof tarefaSchema>

/** Arquivos trocados entre worker e executor na pasta de cada tentativa. */
export const ARQUIVOS = {
  inicio: 'inicio.json',
  pulso: 'pulso',
  logs: 'logs.ndjson',
  cancelar: 'cancelar',
  fim: 'fim.json',
  erroExecutor: 'executor.log',
  parametros: 'parametros.json',
} as const

export const inicioSchema = z.object({
  executorPid: z.number(),
  pid: z.number().nullable(),
  em: z.number(),
})
