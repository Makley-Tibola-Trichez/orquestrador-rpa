import { z } from 'zod'
import { idSchema, nomeSchema, parametrosSchema } from './comum.models'

/** Contrato do `rpa.json`, na raiz da pasta de cada automação. */
export const manifestoSchema = z.object({
  versaoManifesto: z.literal(1),
  chave: z.string().min(1).max(80),
  comando: z.object({
    executavel: z.string().min(1).max(500),
    argumentos: z.array(z.string().max(4000)).max(100).default([]),
  }),
  diretorio: z.string().max(500).default('.'),
  ambiente: z.record(z.string(), z.string()).default({}),
  /** A automação promete encerrar sozinha quando o arquivo RPA_CANCELAMENTO_ARQUIVO aparecer. */
  cancelamentoCooperativo: z.boolean().default(false),
  /** Mostra a janela do programa. Necessário só quando o próprio executável tem interface. */
  mostrarJanela: z.boolean().default(false),
  codigosSemRetentativa: z.array(z.number().int()).default([]),
})
export type Manifesto = z.infer<typeof manifestoSchema>

export const instalacaoSchema = z.object({
  chave: z.string(),
  pasta: z.string(),
  hash: z.string(),
  manifesto: manifestoSchema.nullable(),
  erro: z.string().nullable(),
})
export type Instalacao = z.infer<typeof instalacaoSchema>

export const workerEntradaSchema = z.object({
  nome: nomeSchema,
  poolId: idSchema,
  pausado: z.boolean().default(false),
  ativo: z.boolean().default(true),
})
export type WorkerEntrada = z.infer<typeof workerEntradaSchema>

export type Presenca = 'online' | 'instavel' | 'offline'
export interface WorkerResumo extends WorkerEntrada {
  id: string
  pool: string
  presenca: Presenca
  maquina: string | null
  versao: string | null
  ultimoSinalEm: string | null
  rodando: number
  instalacoes: Instalacao[]
}
/** O segredo só aparece na criação e na troca. */
export interface CredencialWorker {
  id: string
  clientId: string
  clientSecret: string
}

export const RESULTADOS = ['concluida', 'falhou', 'tempo_esgotado', 'cancelada', 'interrompida'] as const
export const resultadoSchema = z.enum(RESULTADOS)
export type Resultado = z.infer<typeof resultadoSchema>

export const linhaWorkerSchema = z.object({
  s: z.number().int().min(0),
  em: z.number().int(),
  n: z.enum(['info', 'erro', 'sistema']),
  t: z.string(),
})
export type LinhaWorker = z.infer<typeof linhaWorkerSchema>

export const encerramentoSchema = z.object({
  resultado: resultadoSchema,
  codigoSaida: z.number().int().nullable(),
  em: z.number().int(),
  erro: z.string().nullable(),
})
export type Encerramento = z.infer<typeof encerramentoSchema>

export const mensagemDoWorkerSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('ola'),
    versao: z.string(),
    maquina: z.string(),
    instalacoes: z.array(instalacaoSchema),
    tentativas: z.array(idSchema),
  }),
  z.object({ tipo: z.literal('sinal') }),
  z.object({ tipo: z.literal('instalacoes'), instalacoes: z.array(instalacaoSchema) }),
  z.object({ tipo: z.literal('aceitar'), tentativaId: idSchema }),
  z.object({
    tipo: z.literal('iniciada'),
    tentativaId: idSchema,
    pid: z.number().int().nullable(),
    em: z.number().int(),
  }),
  z.object({ tipo: z.literal('logs'), tentativaId: idSchema, linhas: z.array(linhaWorkerSchema).max(1000) }),
  z.object({ tipo: z.literal('encerrada'), tentativaId: idSchema, encerramento: encerramentoSchema }),
])
export type MensagemDoWorker = z.infer<typeof mensagemDoWorkerSchema>

export const ordemSchema = z.object({
  tentativaId: idSchema,
  execucaoId: idSchema,
  numero: z.number().int(),
  chave: z.string(),
  tempoLimiteS: z.number(),
  parametros: parametrosSchema,
  variaveis: z.record(z.string(), z.string()),
  segredos: z.record(z.string(), z.string()),
})
export type Ordem = z.infer<typeof ordemSchema>

export const mensagemDaApiSchema = z.discriminatedUnion('tipo', [
  /** Última sequência de log gravada por tentativa; -1 quando não há nenhuma. */
  z.object({ tipo: z.literal('ola_ok'), sequencias: z.record(z.string(), z.number()) }),
  z.object({ tipo: z.literal('oferta'), tentativaId: idSchema }),
  z.object({ tipo: z.literal('iniciar'), ordem: ordemSchema }),
  z.object({ tipo: z.literal('cancelar'), tentativaId: idSchema }),
  z.object({ tipo: z.literal('logs_ok'), tentativaId: idSchema, ate: z.number().int() }),
  z.object({ tipo: z.literal('encerrada_ok'), tentativaId: idSchema }),
])
export type MensagemDaApi = z.infer<typeof mensagemDaApiSchema>

/** Aviso enviado ao navegador: o que mudou. Os dados vêm sempre do REST. */
export interface AvisoPainel {
  recurso: 'execucoes' | 'workers' | 'eventos' | 'logs'
  id?: string
}

export const SINAL_MS = 10_000
export const INSTAVEL_MS = 20_000
export const OFFLINE_MS = 35_000
