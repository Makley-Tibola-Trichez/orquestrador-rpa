import { type LinhaWorker, PREFIXO_SINAL } from '@repo/models'

export interface Sinais {
  fase?: string
  progresso?: number
  itens?: number
  commit?: string
}

/**
 * Lê as linhas opcionais que mudam a tela, como `@rpa {"tipo":"fase","nome":"login"}`.
 * A versão do código só é aceita do próprio worker (nível `sistema`): a automação não pode forjá-la.
 */
export const lerSinais = (linhas: LinhaWorker[]) => {
  const sinais: Sinais = {}
  for (const { n, t } of linhas) {
    if (!t.startsWith(PREFIXO_SINAL)) continue
    try {
      const sinal = JSON.parse(t.slice(PREFIXO_SINAL.length)) as Record<string, unknown>
      if (sinal.tipo === 'fase') sinais.fase = String(sinal.nome).slice(0, 200)
      if (sinal.tipo === 'versao' && n === 'sistema') sinais.commit = String(sinal.commit).slice(0, 64)
      const valor = Math.round(Number(sinal.valor ?? sinal.quantidade))
      if (!Number.isSafeInteger(valor) || valor < 0) continue
      if (sinal.tipo === 'progresso') sinais.progresso = Math.min(100, valor)
      if (sinal.tipo === 'itens') sinais.itens = Math.min(2_000_000_000, valor)
    } catch {
      // Linha fora do formato continua valendo como log comum
    }
  }
  return sinais
}
