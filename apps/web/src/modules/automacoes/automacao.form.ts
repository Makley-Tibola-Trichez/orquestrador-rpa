import { type AutomacaoResumo, automacaoEntradaSchema } from '@repo/models'
import { z } from 'zod'
import { NENHUM } from '~/lib/opcoes'

const semValor = (valor: unknown) => valor === '' || valor === undefined

/** No formulário, "sem token" é uma opção da lista e um campo vazio é "sem limite". */
export const automacaoFormSchema = z
  .looseObject({ gitSegredoId: z.string() })
  .transform(
    (dados) =>
      ({
        ...dados,
        gitSegredoId: dados.gitSegredoId === NENHUM ? null : dados.gitSegredoId,
        poolId: dados.poolId || null,
        limite: semValor(dados.limite) ? null : dados.limite,
        tempoLimiteMin: semValor(dados.tempoLimiteMin) ? null : dados.tempoLimiteMin,
      }) as unknown as z.input<typeof automacaoEntradaSchema>,
  )
  .pipe(automacaoEntradaSchema)

export const valoresIniciais = (editando: AutomacaoResumo | undefined) => ({
  nome: editando?.nome ?? '',
  tipo: editando?.tipo ?? 'agendada',
  poolId: editando?.poolId ?? '',
  vmIds: editando?.vmIds ?? [],
  prioridade: editando?.prioridade ?? 0,
  repetirInterrompida: editando?.repetirInterrompida ?? false,
  descricao: editando?.descricao ?? '',
  areaId: editando?.areaId ?? '',
  processoId: editando?.processoId ?? '',
  origemCodigo: editando?.origemCodigo ?? 'git',
  gitlabUrl: editando?.gitlabUrl ?? '',
  gitReferencia: editando?.gitReferencia ?? 'main',
  gitSegredoId: editando?.gitSegredoId ?? NENHUM,
  pastaLocal: editando?.pastaLocal ?? '',
  diretorio: editando?.diretorio ?? '',
  preparacao: editando?.preparacao ?? '',
  comando: editando?.comando ?? '',
  cancelamentoCooperativo: editando?.cancelamentoCooperativo ?? false,
  mostrarJanela: editando?.mostrarJanela ?? false,
  codigosSemRetentativa: editando?.codigosSemRetentativa ?? '',
  limite: editando ? (editando.limite ?? '') : 1,
  tempoLimiteMin: editando ? (editando.tempoLimiteMin ?? '') : 60,
  retentativas: editando?.retentativas ?? 0,
  esperaRetentativaS: editando?.esperaRetentativaS ?? 60,
  ativo: editando?.ativo ?? true,
})

/** O comando pede os dados do item como argumento? A API reconhece as mesmas formas. */
export const usaItemJson = (comando: unknown) => /\$(ItemJson\b|\{ItemJson\})/i.test(String(comando))

/** Pontos de partida para os campos de preparação e comando. */
export const MODELOS = [
  { nome: 'Python (uv)', preparacao: 'uv sync', comando: 'uv run --no-sync python main.py' },
  {
    nome: 'Node',
    // O npm só cria este arquivo quando termina a instalação
    preparacao: "if (-not (Test-Path 'node_modules/.package-lock.json')) { npm.cmd ci }",
    comando: 'node index.js',
  },
  { nome: 'PowerShell', preparacao: '', comando: './main.ps1' },
]
