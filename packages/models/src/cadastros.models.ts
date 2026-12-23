import { z } from 'zod'
import { idSchema, nomeSchema, textoOpcionalSchema } from './comum.models'

export const areaEntradaSchema = z.object({ nome: nomeSchema, ativo: z.boolean().default(true) })
export type AreaEntrada = z.infer<typeof areaEntradaSchema>
export type Area = AreaEntrada & { id: string }

export const processoEntradaSchema = z.object({
  nome: nomeSchema,
  descricao: textoOpcionalSchema,
  /** Tempo médio que uma pessoa leva para executar o processo. */
  tempoManualMin: z.coerce.number('Informe o tempo em minutos').min(0).max(100_000),
  ativo: z.boolean().default(true),
})
export type ProcessoEntrada = z.infer<typeof processoEntradaSchema>
export type Processo = ProcessoEntrada & { id: string }

export const poolEntradaSchema = z.object({
  nome: nomeSchema,
  descricao: textoOpcionalSchema,
  /** Execuções simultâneas em cada VM do pool. */
  limitePorVm: z.coerce.number().int().min(1, 'Mínimo de 1').max(100).default(1),
  pausado: z.boolean().default(false),
})
export type PoolEntrada = z.infer<typeof poolEntradaSchema>
export type Pool = PoolEntrada & {
  id: string
  vms: number
  vmsOnline: number
  rodando: number
  naFila: number
}

export const automacaoEntradaSchema = z.object({
  nome: nomeSchema,
  /** Liga o cadastro ao `rpa.json` que está na VM. */
  chave: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use letras minúsculas, números e hífens')
    .max(80),
  descricao: textoOpcionalSchema,
  areaId: idSchema,
  processoId: idSchema,
  gitlabUrl: z
    .union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Informe um link http(s)' })])
    .default(''),
  /** Execuções simultâneas desta automação, somando todas as VMs. */
  limite: z.coerce.number().int().min(1).max(100).default(1),
  tempoLimiteMin: z.coerce.number().int().min(1).max(10_080).default(60),
  retentativas: z.coerce.number().int().min(0).max(10).default(0),
  esperaRetentativaS: z.coerce.number().int().min(0).max(86_400).default(60),
  ativo: z.boolean().default(true),
})
export type AutomacaoEntrada = z.infer<typeof automacaoEntradaSchema>

export interface ContadoresExecucao {
  rodando: number
  naFila: number
  atrasadas: number
  demorando: number
}

export interface AutomacaoResumo extends AutomacaoEntrada, ContadoresExecucao {
  id: string
  area: string
  processo: string
  vmsInstaladas: number
  agendamentosAtivos: number
  proximaEm: string | null
}

export const calendarioEntradaSchema = z.object({
  nome: nomeSchema,
  /** Sábados e domingos também contam como dias não úteis. */
  bloqueiaFimDeSemana: z.boolean().default(true),
  dias: z
    .array(z.object({ dia: z.iso.date(), descricao: z.string().trim().max(120).default('') }))
    .max(2000)
    .default([]),
})
export type CalendarioEntrada = z.infer<typeof calendarioEntradaSchema>
export type Calendario = CalendarioEntrada & { id: string }

export const variavelEntradaSchema = z.object({
  nome: z
    .string()
    .trim()
    .regex(/^[A-Z][A-Z0-9_]*$/, 'Use maiúsculas, números e _')
    .max(80)
    .refine((nome) => !nomeDeVariavelProibido(nome), 'Este nome é reservado pelo sistema'),
  valor: z.string().max(10_000),
})
export type VariavelEntrada = z.infer<typeof variavelEntradaSchema>
export type Variavel = VariavelEntrada & { id: string }
export interface Segredo {
  id: string
  nome: string
  atualizadoEm: string
}

const PROIBIDAS = new Set([
  'PATH',
  'PATHEXT',
  'COMSPEC',
  'SYSTEMROOT',
  'WINDIR',
  'TEMP',
  'TMP',
  'VIRTUAL_ENV',
  'CONDA_PREFIX',
  'PSMODULEPATH',
])
/** Nomes que mudariam o programa executado ou o ambiente da linguagem. */
export const nomeDeVariavelProibido = (nome: string) => {
  const n = nome.toUpperCase()
  return PROIBIDAS.has(n) || /^(RPA_|WORKER_|PYTHON|UV_|NODE_|NPM_|PNPM_|LD_|JAVA_TOOL_)/.test(n)
}

export const usuarioEntradaSchema = z.object({
  nome: nomeSchema,
  email: z.email('E-mail inválido').trim().toLowerCase().max(200),
  senha: z.string().min(8, 'Mínimo de 8 caracteres').max(200),
})
export type UsuarioEntrada = z.infer<typeof usuarioEntradaSchema>
export const usuarioAlteracaoSchema = z.object({
  nome: nomeSchema.optional(),
  senha: z.string().min(8, 'Mínimo de 8 caracteres').max(200).optional(),
  ativo: z.boolean().optional(),
})
export type UsuarioAlteracao = z.infer<typeof usuarioAlteracaoSchema>
export interface Usuario {
  id: string
  nome: string
  email: string
  ativo: boolean
}
export interface Sessao {
  id: string
  nome: string
  email: string
}
