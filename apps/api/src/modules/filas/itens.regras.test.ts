import { describe, expect, it } from 'vitest'
import { decidirDesfecho, escolherFila, podeNoItem } from './itens.regras'

const regras = { retentativas: 2, codigosSemRetentativa: '10, 20', repetirInterrompida: false }
const fim = { estado: 'falhou', comecou: true, codigoSaida: 1, tentativas: 1 } as const

describe('decidirDesfecho', () => {
  it('conclui', () => {
    expect(decidirDesfecho({ ...fim, estado: 'concluida' }, regras)).toEqual({
      para: 'concluido',
      falha: false,
    })
  })

  it('repete até o limite do cadastro e depois falha', () => {
    expect(decidirDesfecho({ ...fim, tentativas: 2 }, regras).para).toBe('disponivel')
    expect(decidirDesfecho({ ...fim, tentativas: 3 }, regras)).toEqual({ para: 'falhou', falha: true })
  })

  it('não repete códigos definitivos', () => {
    expect(decidirDesfecho({ ...fim, codigoSaida: 20 }, regras).para).toBe('falhou')
  })

  it.each(['interrompida', 'tempo_esgotado'] as const)('%s vai para revisão', (estado) => {
    expect(decidirDesfecho({ ...fim, estado }, regras)).toEqual({ para: 'em_revisao', falha: true })
  })

  it('repete a interrompida se a fila permitir, mas não para sempre', () => {
    const permite = { ...regras, retentativas: 0, repetirInterrompida: true }
    expect(decidirDesfecho({ ...fim, estado: 'interrompida' }, permite).para).toBe('disponivel')
    expect(decidirDesfecho({ ...fim, estado: 'interrompida', tentativas: 4 }, permite).para).toBe(
      'em_revisao',
    )
  })

  it('cancelar só pede revisão se o programa pode ter agido', () => {
    expect(decidirDesfecho({ ...fim, estado: 'cancelada' }, regras).para).toBe('em_revisao')
    expect(decidirDesfecho({ ...fim, estado: 'cancelada', comecou: false }, regras).para).toBe('cancelado')
  })
})

describe('escolherFila', () => {
  it('prefere a maior prioridade e, no empate, quem espera há mais tempo', () => {
    const a = { nome: 'a', prioridade: 0, ultimaVez: 1 }
    const b = { nome: 'b', prioridade: 0, ultimaVez: 0 }
    const c = { nome: 'c', prioridade: 5, ultimaVez: 9 }
    expect(escolherFila([a, b, c])?.nome).toBe('c')
    expect(escolherFila([a, b])?.nome).toBe('b')
    expect(escolherFila([])).toBeUndefined()
  })
})

describe('podeNoItem', () => {
  it('não mexe no que está com uma VM', () => {
    expect((['reabrir', 'concluir', 'cancelar'] as const).some((a) => podeNoItem(a, 'em_andamento'))).toBe(
      false,
    )
  })
})
