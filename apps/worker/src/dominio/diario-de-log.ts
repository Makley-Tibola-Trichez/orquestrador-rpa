import type { LinhaWorker } from '@repo/models'

const MAX_LINHA = 16_000
const MAX_TOTAL = 50 * 1024 * 1024

/**
 * Transforma cada texto escrito pela automação numa linha numerada, pronta para gravar.
 * Garante três regras: segredo não aparece, linha gigante é cortada e o log tem um tamanho máximo.
 */
export class DiarioDeLog {
  private readonly segredos: string[]
  private sequencia = 0
  private total = 0

  constructor(segredos: string[]) {
    this.segredos = segredos
      .flatMap((segredo) => segredo.split(/\r?\n/))
      // Esconder um valor curto demais, como "1", apagaria pedaços normais do log
      .filter((parte) => parte.length >= 4)
      // Do maior para o menor, para um segredo contido em outro não deixar sobras
      .toSorted((a, b) => b.length - a.length)
  }

  /** Devolve as linhas a gravar: nenhuma se o limite já passou, duas quando ele acaba de passar. */
  anotar(nivel: LinhaWorker['n'], texto: string): LinhaWorker[] {
    if (this.cheio && nivel !== 'sistema') return []
    const linha = this.numerar(nivel, this.cortar(this.ocultar(texto)))
    if (!this.cheio || nivel === 'sistema') return [linha]
    return [linha, this.numerar('sistema', 'Limite de 50 MB de log atingido; o resto foi descartado')]
  }

  private get cheio() {
    return this.total > MAX_TOTAL
  }

  private numerar(n: LinhaWorker['n'], t: string): LinhaWorker {
    this.total += Buffer.byteLength(t)
    const linha = { s: this.sequencia, em: Date.now(), n, t }
    this.sequencia += 1
    return linha
  }

  private ocultar(texto: string) {
    return this.segredos.reduce((resto, segredo) => resto.replaceAll(segredo, '******'), texto)
  }

  private cortar(texto: string) {
    return texto.length > MAX_LINHA ? `${texto.slice(0, MAX_LINHA)} [linha cortada]` : texto
  }
}
