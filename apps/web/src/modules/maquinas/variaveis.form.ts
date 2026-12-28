import type { VariavelDaVm } from '@repo/models'

export interface LinhaVariavel {
  /** Só para a lista da tela. */
  chave: string
  nome: string
  valor: string
  sigilosa: boolean
  /** Sigilosa já gravada: em branco, o valor continua o mesmo. */
  gravada: boolean
}

export const linhaVazia = (): LinhaVariavel => ({
  chave: crypto.randomUUID(),
  nome: '',
  valor: '',
  sigilosa: false,
  gravada: false,
})

export const paraLinhas = (variaveis: VariavelDaVm[]): LinhaVariavel[] =>
  variaveis.map(({ nome, valor, sigilosa }) => ({
    ...linhaVazia(),
    nome,
    valor: valor ?? '',
    sigilosa,
    gravada: sigilosa,
  }))

export const paraEnvio = (linhas: LinhaVariavel[]): VariavelDaVm[] =>
  linhas
    .filter((linha) => linha.nome.trim())
    .map(({ nome, valor, sigilosa, gravada }) => ({
      nome,
      sigilosa,
      valor: gravada && sigilosa && valor === '' ? null : valor,
    }))

/** Lê linhas `NOME=valor`, como num arquivo .env. Linhas vazias e comentários ficam de fora. */
export const lerTexto = (texto: string) =>
  texto.split(/\r?\n/).flatMap((linha) => {
    const [, nome, valor] = /^\s*(?:export\s+)?([^#=\s][^=]*?)\s*=\s*(.*?)\s*$/.exec(linha) ?? []
    if (!nome || valor === undefined) return []
    return [{ nome: nome.toUpperCase(), valor: valor.replace(/^(["'])(.*)\1$/, '$2') }]
  })

/** Quem já existe tem o valor trocado; o resto entra no fim. */
export const juntar = (linhas: LinhaVariavel[], novas: Array<{ nome: string; valor: string }>) => {
  const porNome = new Map(novas.map((nova) => [nova.nome, nova.valor]))
  const atualizadas = linhas
    .filter((linha) => linha.nome || linha.valor)
    .map((linha) => ({ ...linha, valor: porNome.get(linha.nome) ?? linha.valor }))
  const existentes = new Set(atualizadas.map((linha) => linha.nome))
  const entram = [...porNome]
    .filter(([nome]) => !existentes.has(nome))
    .map(([nome, valor]) => ({ ...linhaVazia(), nome, valor }))
  return [...atualizadas, ...entram]
}
