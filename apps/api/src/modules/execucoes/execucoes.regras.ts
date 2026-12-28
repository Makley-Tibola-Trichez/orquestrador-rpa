import { CODIGO_AMBIENTE, type Encerramento, type EstadoExecucao } from '@repo/models'

// Decisões puras sobre execuções: sem banco e sem rede, fáceis de ler e de testar.

/** Ainda não foi entregue a nenhuma VM: pode ser cancelada ou despachada livremente. */
export const AGUARDANDO: EstadoExecucao[] = ['na_fila', 'atrasada', 'aguardando_retentativa']
/** Registrada para o futuro ou esperando: pode ser cancelada na hora. */
export const aindaNaoSaiu = (estado: EstadoExecucao) => estado === 'agendada' || estaAguardando(estado)

/** Já tem uma VM escolhida, que pode estar com o processo aberto. */
export const NA_VM: EstadoExecucao[] = ['pendente', 'em_execucao', 'cancelando']

const FALHAS: EstadoExecucao[] = ['falhou', 'tempo_esgotado', 'interrompida']

export const estaAguardando = (estado: EstadoExecucao) => AGUARDANDO.includes(estado)
export const ehFalha = (estado: EstadoExecucao) => FALHAS.includes(estado)

/** Texto mostrado na tela para uma tentativa que não deu certo. */
export const motivoDaFalha = (fim: Encerramento) => {
  if (fim.erro) return fim.erro.slice(0, 500)
  if (fim.resultado === 'tempo_esgotado') return 'Passou do tempo limite'
  if (fim.codigoSaida === CODIGO_AMBIENTE) return `Falha ao preparar o ambiente (código ${CODIGO_AMBIENTE})`
  return fim.codigoSaida === null ? null : `Terminou com o código ${fim.codigoSaida}`
}

interface LimiteDeRepeticao {
  tentativaAtual: number
  retentativas: number
  /** Texto do cadastro, como "10, 20". */
  codigosSemRetentativa: string
}

export const podeRepetir = (fim: Encerramento, limite: LimiteDeRepeticao) => {
  // `interrompida` nunca repete sozinha: a automação pode já ter agido em outro sistema
  if (fim.resultado !== 'falhou' && fim.resultado !== 'tempo_esgotado') return false
  if (limite.tentativaAtual > limite.retentativas) return false
  const definitivos = limite.codigosSemRetentativa.split(',').filter(Boolean).map(Number)
  return fim.codigoSaida === null || !definitivos.includes(fim.codigoSaida)
}
