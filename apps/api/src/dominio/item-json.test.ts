import { describe, expect, it } from 'vitest'
import { comItemJson, montarArgumento, usaItemJson } from './item-json'

/** O que o programa recebe: o PowerShell 5.1 tira a barra antes das aspas. */
const receber = (argumento: string) => JSON.parse(argumento.replaceAll('\\"', '"'))

const CASOS: Record<string, unknown> = {
  simples: { cliente: 'ACME', valor: 150.9, ativo: true, nada: null, lista: [1, -2, 3e21] },
  'aspas e barras': { a: '"', b: '\\', c: '\\"', d: "'", e: 'C:\\pasta\\', f: '\\u0041', g: '\\\\"\\' },
  'espaços e linhas': { a: 'um dois', b: 'um\r\ndois\ttrês', c: '\b\f\u0000' },
  'acentos e emoji': { a: 'ação', b: '😀', c: '\u2028' },
  'símbolos do cmd': { a: '& | < > ^ % ! ; = ( ) @ ` ~ # * ?', b: '%PATH%', c: '$env:PATH' },
  injeção: { a: "'; Remove-Item x; '", b: '" & calc & "', c: '$(calc)', d: '‘’“”' },
  'nome de campo': { 'com espaço & "aspas"': 1 },
}

describe('montarArgumento', () => {
  it.each(Object.entries(CASOS))('%s chega igual', (_, dados) => {
    expect(receber(montarArgumento(dados))).toEqual(dados)
  })

  it.each(Object.entries(CASOS))('%s não deixa nada que o PowerShell ou o cmd interpretem', (_, dados) => {
    expect(montarArgumento(dados)).toMatch(/^(\\"|\\u[0-9a-f]{4}|[A-Za-z0-9{}[\]:,._+-])*$/)
  })
})

describe('comItemJson', () => {
  it('só mexe no comando que usa $ItemJson', () => {
    expect(comItemJson('node a.mjs', { a: 1 })).toBe('node a.mjs')
    expect(comItemJson('node a.mjs $ItemJson', { a: 1 })).toBe(
      `$ItemJson = '{\\"a\\":1}'\r\nnode a.mjs $ItemJson`,
    )
  })

  it('reconhece as formas de escrever a variável', () => {
    expect(['x $ItemJson', 'x $itemjson', 'x "${ItemJson}"'].every(usaItemJson)).toBe(true)
    expect(['x', 'x ItemJson', 'x $ItemJsonAntigo'].some(usaItemJson)).toBe(false)
  })
})
