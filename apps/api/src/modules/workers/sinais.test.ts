import type { LinhaWorker } from '@repo/models'
import { describe, expect, it } from 'vitest'
import { lerSinais } from './sinais'

const linha = (t: string, n: LinhaWorker['n'] = 'info'): LinhaWorker => ({ s: 0, em: 0, n, t })

describe('lerSinais', () => {
  it('fica com o último valor de cada sinal e ignora linhas comuns', () => {
    expect(
      lerSinais([
        linha('começando'),
        linha('@rpa {"tipo":"progresso","valor":10}'),
        linha('@rpa {"tipo":"progresso","valor":250}'),
        linha('@rpa {"tipo":"itens","quantidade":3}'),
        linha('@rpa {"tipo":"fase","nome":"login"}'),
      ]),
    ).toEqual({ progresso: 100, itens: 3, fase: 'login' })
  })
  it('não quebra com formato inválido', () => {
    expect(lerSinais([linha('@rpa {quebrado'), linha('@rpa {"tipo":"itens","quantidade":-1}')])).toEqual({})
  })
  it('só aceita a versão do código vinda do worker', () => {
    const versao = '@rpa {"tipo":"versao","commit":"abc123"}'
    expect(lerSinais([linha(versao)])).toEqual({})
    expect(lerSinais([linha(versao, 'sistema')])).toEqual({ commit: 'abc123' })
  })
})
