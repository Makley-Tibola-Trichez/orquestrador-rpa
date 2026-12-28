import { describe, expect, it } from 'vitest'
import { montarRoteiro } from './roteiro'

describe('montarRoteiro', () => {
  it('confere o resultado da preparação antes de rodar o comando', () => {
    const linhas = montarRoteiro({ preparacao: 'uv sync', comando: 'uv run main.py', pasta: 'C:\\a' }).split(
      '\r\n',
    )
    const [preparo, conferencia, comando] = ['uv sync', 'exit 78', 'uv run main.py'].map((trecho) =>
      linhas.findIndex((linha) => linha.includes(trecho)),
    )
    expect([preparo, conferencia, comando]).toEqual(
      [preparo, conferencia, comando].toSorted((a = 0, b = 0) => a - b),
    )
    expect(linhas).toContain('exit $LASTEXITCODE')
  })
  it('sem preparação não cria conferência', () => {
    expect(montarRoteiro({ preparacao: '', comando: 'node index.js', pasta: 'C:\\a' })).not.toContain(
      'exit 78',
    )
  })
})
