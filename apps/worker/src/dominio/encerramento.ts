import type { Encerramento } from '@repo/models'

/** Formas de uma tentativa terminar sem o resultado normal do programa. */

export const falhou = (erro: string): Encerramento => ({
  resultado: 'falhou',
  codigoSaida: null,
  em: Date.now(),
  erro,
})

/** Não dá para saber como terminou. O servidor nunca repete sozinho uma execução interrompida. */
export const interrompida = (erro: string): Encerramento => ({
  resultado: 'interrompida',
  codigoSaida: null,
  em: Date.now(),
  erro,
})
