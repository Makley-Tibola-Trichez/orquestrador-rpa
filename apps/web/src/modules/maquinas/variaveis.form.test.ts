import { describe, expect, it } from 'vitest'
import { juntar, lerTexto, paraEnvio, paraLinhas } from './variaveis.form'

describe('lerTexto', () => {
  it('lê o formato .env', () => {
    const texto = '# comentário\nPASTA=C:\\saida\n\nurl = "https://a?b=c"\nexport VAZIA=\nsem igual'
    expect(lerTexto(texto)).toEqual([
      { nome: 'PASTA', valor: 'C:\\saida' },
      { nome: 'URL', valor: 'https://a?b=c' },
      { nome: 'VAZIA', valor: '' },
    ])
  })
})

describe('edição', () => {
  const gravadas = paraLinhas([
    { nome: 'A', valor: '1', sigilosa: false },
    { nome: 'SENHA', valor: null, sigilosa: true },
  ])

  it('sigilosa em branco mantém o valor atual', () => {
    expect(paraEnvio(gravadas)[1]).toEqual({ nome: 'SENHA', valor: null, sigilosa: true })
  })

  it('colar troca as existentes e acrescenta as novas', () => {
    const linhas = juntar(gravadas, [
      { nome: 'A', valor: '2' },
      { nome: 'B', valor: '3' },
    ])
    expect(paraEnvio(linhas).map((v) => [v.nome, v.valor])).toEqual([
      ['A', '2'],
      ['SENHA', null],
      ['B', '3'],
    ])
  })
})
