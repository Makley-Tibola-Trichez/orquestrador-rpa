import { z } from 'zod'
import { idSchema, nomeSchema, parametrosSchema } from './comum.models'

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
}
/** O segredo só aparece na criação e na troca. */
export interface CredencialWorker {
  id: string
  clientId: string
  clientSecret: string
  /** Endereços que vão no .env da VM, junto com a credencial. */
  orquestradorUrl: string
  authUrl: string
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
    tentativas: z.array(idSchema),
  }),
  z.object({ tipo: z.literal('sinal') }),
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

/** De onde o worker pega o código antes de executar. */
export const codigoSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('git'),
    url: z.url(),
    referencia: z.string(),
    /** Token de leitura; nulo em repositório público. */
    token: z.string().nullable(),
  }),
  z.object({ tipo: z.literal('pasta'), caminho: z.string() }),
])
export type Codigo = z.infer<typeof codigoSchema>

/** Como preparar e iniciar o programa: tudo o que foi configurado na tela. */
export const comandoSchema = z.object({
  codigo: codigoSchema,
  diretorio: z.string(),
  preparacao: z.string(),
  comando: z.string(),
  cooperativo: z.boolean(),
  mostrarJanela: z.boolean(),
})
export type Comando = z.infer<typeof comandoSchema>

/** Tudo o que a VM precisa para rodar uma tentativa. Nada é configurado na própria VM. */
export const ordemSchema = z.object({
  tentativaId: idSchema,
  execucaoId: idSchema,
  automacaoId: idSchema,
  automacao: z.string(),
  numero: z.number().int(),
  comando: comandoSchema,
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

/**
 * Linhas que começam com isto no log mudam a tela: `@rpa {"tipo":"fase","nome":"login"}`.
 * A automação informa fase, progresso e itens; a versão do código é informada pelo próprio worker.
 */
export const PREFIXO_SINAL = '@rpa '

/** Código de saída reservado: o ambiente não pôde ser preparado. */
export const CODIGO_AMBIENTE = 78

export const SINAL_MS = 10_000
export const INSTAVEL_MS = 20_000
export const OFFLINE_MS = 35_000
