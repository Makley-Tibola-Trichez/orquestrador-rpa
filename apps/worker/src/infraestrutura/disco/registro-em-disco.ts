import { closeSync, existsSync, openSync, readSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { encerramentoSchema, type LinhaWorker, linhaWorkerSchema } from '@repo/models'
import { z } from 'zod'
import type { RegistroDaTentativa } from '../../aplicacao/portas'
import type { Situacao } from '../../dominio/tentativa'
import { ARQUIVOS, lerJson } from './arquivos'

const LINHAS_POR_LOTE = 500
const BYTES_POR_LEITURA = 1024 * 1024
const QUEBRA_DE_LINHA = 10

const inicioSchema = z.object({ executorPid: z.number(), pid: z.number().nullable(), em: z.number() })

const existeProcesso = (pid: number) => {
  try {
    // Sinal 0 não mata: só pergunta se o processo existe
    process.kill(pid, 0)
    return true
  } catch (erro) {
    return erro instanceof Error && 'code' in erro && erro.code === 'EPERM'
  }
}

/** Lê o que o executor grava. O log é lido aos poucos, sempre a partir de onde a leitura parou. */
export class RegistroEmDisco implements RegistroDaTentativa {
  private posicao = 0
  /** Começo de uma linha que ainda não terminou de ser escrita. */
  private resto = Buffer.alloc(0)
  private pendentes: LinhaWorker[] = []

  constructor(private readonly pasta: string) {}

  situacao(): Situacao {
    const inicio = inicioSchema.safeParse(lerJson(this.arquivo('inicio'))).data
    const pulso = this.arquivo('pulso')
    return {
      inicio,
      fim: encerramentoSchema.safeParse(lerJson(this.arquivo('fim'))).data,
      executorAberto: inicio !== undefined && existeProcesso(inicio.executorPid),
      ultimoPulsoEm: existsSync(pulso) ? statSync(pulso).mtimeMs : undefined,
    }
  }

  linhasDepoisDe(sequencia: number) {
    this.pendentes = this.pendentes.filter((linha) => linha.s > sequencia)
    // Blocos antigos, já confirmados, são pulados até achar algo novo
    while (this.pendentes.length === 0 && this.lerBloco(sequencia));
    return this.pendentes.slice(0, LINHAS_POR_LOTE)
  }

  /** Lê mais um pedaço do arquivo. Devolve `true` se ainda pode haver mais depois dele. */
  private lerBloco(sequencia: number) {
    const caminho = this.arquivo('logs')
    if (!existsSync(caminho)) return false
    const descritor = openSync(caminho, 'r')
    try {
      const bloco = Buffer.alloc(BYTES_POR_LEITURA)
      const lidos = readSync(descritor, bloco, 0, BYTES_POR_LEITURA, this.posicao)
      this.posicao += lidos
      const dados = Buffer.concat([this.resto, bloco.subarray(0, lidos)])
      const fim = dados.lastIndexOf(QUEBRA_DE_LINHA) + 1
      this.resto = Buffer.from(dados.subarray(fim))
      for (const texto of dados.subarray(0, fim).toString('utf8').split('\n')) {
        if (!texto) continue
        const linha = linhaWorkerSchema.parse(JSON.parse(texto))
        if (linha.s > sequencia) this.pendentes.push(linha)
      }
      return lidos === BYTES_POR_LEITURA
    } finally {
      closeSync(descritor)
    }
  }

  private arquivo(nome: keyof typeof ARQUIVOS) {
    return join(this.pasta, ARQUIVOS[nome])
  }
}
