import { z } from 'zod'
import { idSchema, nomeSchema, prioridadeSchema, textoOpcionalSchema } from './comum.models'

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
  /** Execuções agendadas e sob demanda ao mesmo tempo em cada VM do pool. */
  limitePorVm: z.coerce.number().int().min(1, 'Mínimo de 1').max(100).default(1),
  /** Itens de fila ao mesmo tempo em cada VM, em vagas separadas das de cima. Com 0, o pool não atende filas. */
  limiteFilaPorVm: z.coerce.number().int().min(0).max(100).default(0),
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

const scriptSchema = z.string().trim().max(20_000)

/** `execucao` só roda quando alguém pede, `agendada` segue horários e `fila` roda uma vez por item registrado. */
export const TIPOS_AUTOMACAO = ['execucao', 'agendada', 'fila'] as const
export const tipoAutomacaoSchema = z.enum(TIPOS_AUTOMACAO)
export type TipoAutomacao = z.infer<typeof tipoAutomacaoSchema>

const camposAutomacaoSchema = z.object({
  tipo: tipoAutomacaoSchema.default('agendada'),
  nome: nomeSchema,
  descricao: textoOpcionalSchema,
  areaId: idSchema,
  processoId: idSchema,

  /** De onde a VM pega o código: baixa do GitLab ou usa uma pasta que já está nela. */
  origemCodigo: z.enum(['git', 'pasta']).default('git'),
  gitlabUrl: z
    .union([
      z.literal(''),
      z
        .url({ protocol: /^https?$/, error: 'Informe um link http(s)' })
        .refine(
          (link) => !/^https?:\/\/[^/]*@/i.test(link),
          'Não coloque usuário ou token no link: use um segredo',
        )
        .refine((link) => !link.includes('/-/'), 'Use o link do projeto, sem a parte a partir de /-/'),
    ])
    .default(''),
  /** Branch ou tag. */
  gitReferencia: z
    .string()
    .trim()
    .max(200)
    .regex(/^(?!-)[\w./-]*$/, 'Use o nome de uma branch ou tag')
    .default('main'),
  /** Segredo com o token de leitura do repositório; nulo quando ele é público. */
  gitSegredoId: idSchema.nullable().default(null),
  pastaLocal: z.string().trim().max(500).default(''),

  /** Pasta do programa dentro do código; vazio é a raiz. */
  diretorio: z
    .string()
    .trim()
    .max(300)
    .refine(
      (pasta) => !/^([\\/]|[a-z]:)|(^|[\\/])\.\.([\\/]|$)/i.test(pasta),
      'Use uma pasta de dentro do projeto',
    )
    .default(''),
  /** PowerShell que instala o que a automação precisa. Falha aqui encerra com o código 78. */
  preparacao: scriptSchema.default(''),
  /** PowerShell que inicia a automação. */
  comando: scriptSchema.min(1, 'Informe o comando que inicia a automação'),
  /** A automação promete encerrar sozinha quando o arquivo RPA_CANCELAMENTO_ARQUIVO aparecer. */
  cancelamentoCooperativo: z.boolean().default(false),
  /** Mostra a janela do console. Necessário só quando o próprio programa depende dela. */
  mostrarJanela: z.boolean().default(false),
  /** Códigos de saída que não adianta repetir, separados por vírgula. */
  codigosSemRetentativa: z
    .string()
    .trim()
    .regex(/^(-?\d+(\s*,\s*-?\d+)*)?$/, 'Use números separados por vírgula')
    .default(''),

  /** Onde roda. Só nos tipos execução e fila: nas agendadas, cada agendamento escolhe o seu. */
  poolId: idSchema.nullable().default(null),
  /** Só na fila: VMs do pool que podem receber itens. Vazio são todas. */
  vmIds: z.array(idSchema).max(500).default([]),
  /** Vale para execução e fila; nas agendadas, a prioridade fica no agendamento. */
  prioridade: prioridadeSchema,
  /** Execuções simultâneas desta automação, somando todas as VMs. Nulo, só na fila, é sem limite próprio. */
  limite: z.coerce.number().int().min(1).max(1000).nullable().default(1),
  /** Nulo, só na fila, é sem limite de tempo. */
  tempoLimiteMin: z.coerce.number().int().min(1).max(10_080).nullable().default(60),
  /** Só na fila: repete sozinho o item interrompido ou que passou do tempo, em vez de mandar para revisão. */
  repetirInterrompida: z.boolean().default(false),
  retentativas: z.coerce.number().int().min(0).max(10).default(0),
  esperaRetentativaS: z.coerce.number().int().min(0).max(86_400).default(60),
  ativo: z.boolean().default(true),
})

export const automacaoEntradaSchema = camposAutomacaoSchema.superRefine((dados, contexto) => {
  const exigir = (campo: 'gitlabUrl' | 'gitReferencia' | 'pastaLocal', message: string) => {
    if (!dados[campo]) contexto.addIssue({ code: 'custom', path: [campo], message })
  }
  if (dados.tipo !== 'agendada' && !dados.poolId)
    contexto.addIssue({ code: 'custom', path: ['poolId'], message: 'Escolha o pool' })
  if (dados.tipo !== 'fila')
    for (const campo of ['limite', 'tempoLimiteMin'] as const)
      if (dados[campo] === null)
        contexto.addIssue({ code: 'custom', path: [campo], message: 'Informe um valor' })
  if (dados.origemCodigo === 'pasta') return exigir('pastaLocal', 'Informe a pasta')
  exigir('gitlabUrl', 'Informe o link do projeto')
  exigir('gitReferencia', 'Informe a branch ou a tag')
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
  /** VMs ativas nos pools em que a automação está agendada. */
  vms: number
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

const nomeDeVariavelSchema = z
  .string()
  .trim()
  .regex(/^[A-Z][A-Z0-9_]*$/, 'Use maiúsculas, números e _')
  .max(80)
  .refine((nome) => !nomeDeVariavelProibido(nome), 'Este nome é reservado pelo sistema')

export const variavelEntradaSchema = z.object({ nome: nomeDeVariavelSchema, valor: z.string().max(10_000) })
export type VariavelEntrada = z.infer<typeof variavelEntradaSchema>
export type Variavel = VariavelEntrada & { id: string }
export interface Segredo {
  id: string
  nome: string
  atualizadoEm: string
}

/** Variáveis de uma VM. Valem mais que as globais de mesmo nome. */
export const variaveisDaVmSchema = z.object({
  variaveis: z
    .array(
      z.object({
        nome: nomeDeVariavelSchema,
        /** Nulo mantém o valor sigiloso já gravado, que a tela nunca recebe. */
        valor: z.string().max(10_000).nullable(),
        sigilosa: z.boolean().default(false),
      }),
    )
    .max(200)
    .refine((lista) => new Set(lista.map((v) => v.nome)).size === lista.length, 'Há nomes repetidos'),
})
export type VariaveisDaVm = z.infer<typeof variaveisDaVmSchema>
export type VariavelDaVm = VariaveisDaVm['variaveis'][number]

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
