import type { Encerramento } from '@repo/models'
import { describe, expect, it } from 'vitest'
import { motivoDaFalha, podeRepetir } from './execucoes.regras'

const fim = (dados: Partial<Encerramento>): Encerramento => ({
  resultado: 'falhou',
  codigoSaida: 1,
  em: 0,
  erro: null,
  ...dados,
})
const limite = { tentativaAtual: 1, retentativas: 1, codigosSemRetentativa: '' }

describe('podeRepetir', () => {
  it('repete falha enquanto houver retentativas', () => {
    expect(podeRepetir(fim({}), limite)).toBe(true)
    expect(podeRepetir(fim({}), { ...limite, tentativaAtual: 2 })).toBe(false)
  })
  it('nunca repete execução interrompida', () => {
    expect(podeRepetir(fim({ resultado: 'interrompida' }), limite)).toBe(false)
  })
  it('respeita os códigos que não adianta repetir', () => {
    const comCodigos = { ...limite, codigosSemRetentativa: '10, 20' }
    expect(podeRepetir(fim({ codigoSaida: 20 }), comCodigos)).toBe(false)
    expect(podeRepetir(fim({ codigoSaida: 3 }), comCodigos)).toBe(true)
  })
  it('sem códigos configurados, o código 0 não vira exceção', () => {
    expect(podeRepetir(fim({ resultado: 'tempo_esgotado', codigoSaida: 0 }), limite)).toBe(true)
  })
})

describe('motivoDaFalha', () => {
  it('explica o código reservado para o ambiente', () => {
    expect(motivoDaFalha(fim({ codigoSaida: 78 }))).toContain('preparar o ambiente')
  })
})
