import type { EstadoExecucao, EstadoItem } from '@repo/models'

// Decisões puras sobre filas: sem banco e sem rede, fáceis de ler e de testar.

/** Itens seguidos que terminam mal até a fila parar sozinha. */
export const FALHAS_PARA_PAUSAR = 5
/** Repetições mínimas de um item interrompido, quando a fila permite repetir. */
const REPETICOES_DE_INTERROMPIDO = 3

interface Fim {
  /** Como a execução do item terminou. */
  estado: EstadoExecucao
  /** A VM recebeu a ordem, então o programa pode ter agido. */
  comecou: boolean
  codigoSaida: number | null
  /** Entregas do item, contando esta. */
  tentativas: number
}

interface RegrasDaFila {
  retentativas: number
  /** Texto do cadastro, como "10, 20". */
  codigosSemRetentativa: string
  repetirInterrompida: boolean
}

export interface Desfecho {
  para: EstadoItem
  /** Terminou mal por conta própria, e não porque alguém cancelou. */
  falha: boolean
}

/** Para onde vai o item quando a execução dele termina. */
export const decidirDesfecho = (fim: Fim, regras: RegrasDaFila): Desfecho => {
  if (fim.estado === 'concluida') return { para: 'concluido', falha: false }
  // Cancelado no meio do caminho: a ação pode ter sido feita, então uma pessoa confere
  if (fim.estado === 'cancelada') return { para: fim.comecou ? 'em_revisao' : 'cancelado', falha: false }

  if (fim.estado === 'falhou') {
    const definitivos = regras.codigosSemRetentativa.split(',').filter(Boolean).map(Number)
    const definitivo = fim.codigoSaida !== null && definitivos.includes(fim.codigoSaida)
    const repetir = !definitivo && fim.tentativas <= regras.retentativas
    return repetir ? { para: 'disponivel', falha: false } : { para: 'falhou', falha: true }
  }

  // Interrompida ou tempo esgotado: não dá para saber até onde o programa foi
  const limite = Math.max(regras.retentativas, REPETICOES_DE_INTERROMPIDO)
  if (regras.repetirInterrompida && fim.tentativas <= limite) return { para: 'disponivel', falha: false }
  return { para: 'em_revisao', falha: true }
}

export interface Candidata {
  /** Prioridade do próximo item da fila. */
  prioridade: number
  /** Quando esta fila recebeu a última vaga; quanto menor, há mais tempo ela espera. */
  ultimaVez: number
}

/** Maior prioridade primeiro; no empate, a fila que espera há mais tempo. */
export const escolherFila = <T extends Candidata>(candidatas: T[]): T | undefined =>
  candidatas.toSorted((a, b) => b.prioridade - a.prioridade || a.ultimaVez - b.ultimaVez)[0]

const ACOES = {
  reabrir: ['falhou', 'em_revisao', 'concluido', 'cancelado'],
  concluir: ['falhou', 'em_revisao'],
  cancelar: ['recebido', 'disponivel', 'falhou', 'em_revisao'],
} satisfies Record<string, EstadoItem[]>
export type AcaoNoItem = keyof typeof ACOES

/** O que uma pessoa pode fazer em cada estado. Cancelar um item em andamento passa pela execução dele. */
export const podeNoItem = (acao: AcaoNoItem, estado: EstadoItem) =>
  (ACOES[acao] as EstadoItem[]).includes(estado)
