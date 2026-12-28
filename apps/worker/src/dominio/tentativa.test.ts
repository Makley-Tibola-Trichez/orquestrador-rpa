import type { LinhaWorker } from '@repo/models'
import { describe, expect, it } from 'vitest'
import { falhou } from './encerramento'
import { Tentativa } from './tentativa'

const linha: LinhaWorker = { s: 0, em: 0, n: 'info', t: 'oi' }
const inicio = { executorPid: 1, pid: 2, em: 0 }
const tipos = (mensagens: Array<{ tipo: string }>) => mensagens.map((m) => m.tipo)

describe('envio ao servidor', () => {
  it('manda início, depois logs e só no fim o encerramento', () => {
    const tentativa = new Tentativa('a')
    expect(tipos(tentativa.proximasMensagens(inicio, falhou('x'), [linha]))).toEqual(['iniciada', 'logs'])
    expect(tentativa.podeEnviar).toBe(false)
    tentativa.confirmarLogs(0)
    expect(tentativa.podeEnviar).toBe(true)
    expect(tipos(tentativa.proximasMensagens(inicio, falhou('x'), []))).toEqual(['encerrada'])
  })
  it('sem novidade não fica esperando confirmação', () => {
    const tentativa = new Tentativa('a')
    expect(tentativa.proximasMensagens(undefined, undefined, [])).toEqual([])
    expect(tentativa.podeEnviar).toBe(true)
  })
})

describe('encerramento', () => {
  const tentativa = new Tentativa('a', -1, 0)
  const viva = { inicio, executorAberto: true, ultimoPulsoEm: 100_000 }

  it('continua rodando enquanto o executor pulsa', () => {
    expect(tentativa.encerramento(viva, 120_000)).toBeUndefined()
  })
  it('é interrompida se o pulso parou, mesmo com o número do processo em uso', () => {
    expect(tentativa.encerramento(viva, 200_000)?.resultado).toBe('interrompida')
  })
  it('espera um minuto antes de concluir que o executor sumiu', () => {
    expect(tentativa.encerramento({ executorAberto: false }, 59_000)).toBeUndefined()
    expect(tentativa.encerramento({ executorAberto: false }, 61_000)?.resultado).toBe('interrompida')
  })
})
