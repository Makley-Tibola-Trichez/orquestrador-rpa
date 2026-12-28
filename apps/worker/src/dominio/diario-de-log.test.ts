import { describe, expect, it } from 'vitest'
import { DiarioDeLog } from './diario-de-log'

describe('DiarioDeLog', () => {
  it('numera as linhas e esconde os segredos, do maior para o menor', () => {
    const diario = new DiarioDeLog(['senha', 'senha-longa', 'ab'])
    expect(diario.anotar('info', 'x senha-longa ab senha')[0]).toMatchObject({
      s: 0,
      t: 'x ****** ab ******',
    })
    expect(diario.anotar('erro', 'y')[0]).toMatchObject({ s: 1, n: 'erro' })
  })
  it('avisa uma vez ao passar do limite e depois só aceita mensagens do sistema', () => {
    const diario = new DiarioDeLog([])
    const grande = 'x'.repeat(16_000)
    let linhas = diario.anotar('info', grande)
    while (linhas.length === 1) linhas = diario.anotar('info', grande)
    expect(linhas[1]?.t).toContain('Limite de 50 MB')
    expect(diario.anotar('info', 'a')).toEqual([])
    expect(diario.anotar('sistema', 'b')).toHaveLength(1)
  })
})
