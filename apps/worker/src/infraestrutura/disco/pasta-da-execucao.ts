import { existsSync, openSync, writeFileSync, writeSync } from 'node:fs'
import { join } from 'node:path'
import type { Encerramento, LinhaWorker } from '@repo/models'
import type { PastaDaExecucao } from '../../aplicacao/portas'
import type { Inicio } from '../../dominio/tentativa'
import { ARQUIVOS, gravarJson } from './arquivos'

/** O lado do executor: escreve os arquivos que `RegistroEmDisco` lê no worker. */
export class PastaDaExecucaoEmDisco implements PastaDaExecucao {
  private readonly logs: number

  constructor(private readonly pasta: string) {
    this.logs = openSync(this.arquivo('logs'), 'a')
  }

  gravarInicio(inicio: Inicio) {
    gravarJson(this.arquivo('inicio'), inicio)
  }

  gravarFim(fim: Encerramento) {
    gravarJson(this.arquivo('fim'), fim)
  }

  gravarRoteiro(conteudo: string) {
    // Sem o BOM, o PowerShell 5 do Windows lê os acentos errado
    writeFileSync(this.arquivo('roteiro'), `\uFEFF${conteudo}`)
    return this.arquivo('roteiro')
  }

  anexarLinhas(linhas: LinhaWorker[]) {
    for (const linha of linhas) writeSync(this.logs, `${JSON.stringify(linha)}\n`)
  }

  /** O que importa é a data de modificação do arquivo. */
  pulsar() {
    writeFileSync(this.arquivo('pulso'), String(Date.now()))
  }

  cancelamentoPedido() {
    return existsSync(this.arquivo('cancelar'))
  }

  private arquivo(nome: keyof typeof ARQUIVOS) {
    return join(this.pasta, ARQUIVOS[nome])
  }
}
