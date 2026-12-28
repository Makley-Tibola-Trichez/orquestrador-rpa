import { mkdirSync, readdirSync, rmSync, statSync, utimesSync } from 'node:fs'
import { join } from 'node:path'
import type { ArmazemDeCodigo } from '../../aplicacao/limpar-codigo'

/** A data de modificação da pasta de uma versão guarda a última vez em que ela foi usada. */
export const marcarUso = (pasta: string) => utimesSync(pasta, new Date(), new Date())

/** Versões baixadas, em `dados/codigo/<automação>/<versão>`. */
export class ArmazemEmDisco implements ArmazemDeCodigo {
  private readonly raiz: string

  constructor(dados: string) {
    this.raiz = join(dados, 'codigo')
    mkdirSync(this.raiz, { recursive: true })
  }

  listarVersoes() {
    return readdirSync(this.raiz).flatMap((automacao) =>
      readdirSync(join(this.raiz, automacao)).map((versao) => {
        const pasta = join(this.raiz, automacao, versao)
        return { pasta, usadaEm: statSync(pasta).mtimeMs }
      }),
    )
  }

  apagar(pasta: string) {
    rmSync(pasta, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 })
  }
}
