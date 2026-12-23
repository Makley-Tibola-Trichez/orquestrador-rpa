import { spawn } from 'node:child_process'
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  type Encerramento,
  encerramentoSchema,
  type Instalacao,
  type LinhaWorker,
  linhaWorkerSchema,
  type Ordem,
} from '@repo/models'
import { ambienteLimpo } from './ambiente'
import { env } from './env'
import { resolverComando } from './manifestos'
import { ARQUIVOS, inicioSchema, type Tarefa } from './tarefa'

const RAIZ = join(env.WORKER_DADOS, 'tentativas')
const PULSO_VENCIDO_MS = 60_000
const MAX_LINHAS = 500
const MAX_BYTES = 1024 * 1024

export const pastaDe = (id: string) => join(RAIZ, id)
const arquivo = (id: string, nome: keyof typeof ARQUIVOS) => join(pastaDe(id), ARQUIVOS[nome])
const lerJson = (caminho: string): unknown =>
  existsSync(caminho) ? JSON.parse(readFileSync(caminho, 'utf8')) : undefined

/** O disco é a fonte da verdade: sobrevive a reinícios do worker e a quedas do servidor. */
export const listarTentativas = () => {
  mkdirSync(RAIZ, { recursive: true })
  return readdirSync(RAIZ)
}

export const falharSemIniciar = (id: string, erro: string) =>
  writeFileSync(
    arquivo(id, 'fim'),
    JSON.stringify({ resultado: 'falhou', codigoSaida: null, em: Date.now(), erro } satisfies Encerramento),
  )

export const iniciar = (ordem: Ordem, instalacao: Instalacao | undefined) => {
  const id = ordem.tentativaId
  // Ordem repetida: a pasta já existe, então o processo já foi iniciado
  if (existsSync(pastaDe(id))) return
  mkdirSync(pastaDe(id), { recursive: true })
  if (!instalacao?.manifesto)
    return falharSemIniciar(id, instalacao?.erro ?? 'A automação não está mais nesta VM')
  const { manifesto } = instalacao
  try {
    const { executavel, diretorio } = resolverComando(instalacao.pasta, manifesto)
    writeFileSync(arquivo(id, 'parametros'), JSON.stringify(ordem.parametros))
    const tarefa: Tarefa = {
      pasta: pastaDe(id),
      executavel,
      argumentos: manifesto.comando.argumentos,
      diretorio,
      ambiente: {
        ...ambienteLimpo(process.env),
        PYTHONUTF8: '1',
        PYTHONUNBUFFERED: '1',
        ...manifesto.ambiente,
        ...ordem.variaveis,
        ...ordem.segredos,
        RPA_EXECUCAO_ID: ordem.execucaoId,
        RPA_TENTATIVA_ID: id,
        RPA_TENTATIVA_NUMERO: String(ordem.numero),
        RPA_PARAMETROS_ARQUIVO: arquivo(id, 'parametros'),
        RPA_CANCELAMENTO_ARQUIVO: arquivo(id, 'cancelar'),
      },
      tempoLimiteS: ordem.tempoLimiteS,
      cooperativo: manifesto.cancelamentoCooperativo,
      mostrarJanela: manifesto.mostrarJanela,
      ocultar: Object.values(ordem.segredos),
    }
    const emTs = import.meta.url.endsWith('.ts')
    const script = fileURLToPath(new URL(emTs ? './executor.ts' : './executor.js', import.meta.url))
    const saidaDeErro = openSync(arquivo(id, 'erroExecutor'), 'a')
    const executor = spawn(
      process.execPath,
      [...(emTs ? ['--import', import.meta.resolve('tsx')] : []), script],
      {
        detached: true,
        windowsHide: true,
        stdio: ['pipe', 'ignore', saidaDeErro],
      },
    )
    closeSync(saidaDeErro)
    executor.on('exit', () => {
      if (existsSync(pastaDe(id)) && !existsSync(arquivo(id, 'inicio')) && !existsSync(arquivo(id, 'fim')))
        falharSemIniciar(
          id,
          `O executor não abriu: ${readFileSync(arquivo(id, 'erroExecutor'), 'utf8').slice(0, 1000)}`,
        )
    })
    executor.on('error', (erro) => falharSemIniciar(id, `Não foi possível abrir o executor: ${erro.message}`))
    executor.stdin?.on('error', () => undefined)
    executor.stdin?.end(JSON.stringify(tarefa))
    executor.unref()
  } catch (erro) {
    falharSemIniciar(id, erro instanceof Error ? erro.message : String(erro))
  }
}

export const pedirCancelamento = (id: string) => {
  if (existsSync(pastaDe(id))) writeFileSync(arquivo(id, 'cancelar'), '')
}

const existeProcesso = (pid: number) => {
  try {
    process.kill(pid, 0)
    return true
  } catch (erro) {
    return erro instanceof Error && 'code' in erro && erro.code === 'EPERM'
  }
}

/** Acompanha uma tentativa pelos arquivos e lembra o que já foi confirmado pelo servidor. */
export class Acompanhamento {
  private posicao = 0
  private resto = Buffer.alloc(0)
  private pendentes: LinhaWorker[] = []
  private readonly desde = Date.now()
  inicioEnviado = false
  aguardando = false

  constructor(
    readonly id: string,
    private confirmada = -1,
  ) {}

  inicio() {
    return inicioSchema.safeParse(lerJson(arquivo(this.id, 'inicio'))).data
  }

  confirmar(ate: number) {
    this.confirmada = Math.max(this.confirmada, ate)
    this.pendentes = this.pendentes.filter((linha) => linha.s > this.confirmada)
    this.aguardando = false
  }

  /** Próximo lote de linhas ainda não confirmadas. */
  linhas() {
    if (this.pendentes.length === 0) this.lerDisco()
    return this.pendentes.slice(0, MAX_LINHAS)
  }

  private lerDisco() {
    const caminho = arquivo(this.id, 'logs')
    if (!existsSync(caminho)) return
    const descritor = openSync(caminho, 'r')
    try {
      const bloco = Buffer.alloc(MAX_BYTES)
      const lidos = readSync(descritor, bloco, 0, MAX_BYTES, this.posicao)
      this.posicao += lidos
      const dados = Buffer.concat([this.resto, bloco.subarray(0, lidos)])
      const fim = dados.lastIndexOf(10) + 1
      this.resto = Buffer.from(dados.subarray(fim))
      for (const texto of dados.subarray(0, fim).toString('utf8').split('\n')) {
        if (!texto) continue
        const linha = linhaWorkerSchema.parse(JSON.parse(texto))
        if (linha.s > this.confirmada) this.pendentes.push(linha)
      }
      // Blocos antigos, já confirmados, são pulados até achar algo novo
      if (this.pendentes.length === 0 && lidos === MAX_BYTES) this.lerDisco()
    } finally {
      closeSync(descritor)
    }
  }

  fim(): Encerramento | undefined {
    const fim = encerramentoSchema.safeParse(lerJson(arquivo(this.id, 'fim'))).data
    if (fim) return fim
    if (Date.now() - this.desde < PULSO_VENCIDO_MS) return undefined
    const inicio = this.inicio()
    const pulso = arquivo(this.id, 'pulso')
    const parado = !existsSync(pulso) || Date.now() - statSync(pulso).mtimeMs > PULSO_VENCIDO_MS
    if (inicio && existeProcesso(inicio.executorPid) && !parado) return undefined
    return {
      resultado: 'interrompida',
      codigoSaida: null,
      em: Date.now(),
      erro: 'O processo terminou sem informar o resultado (VM reiniciada?)',
    }
  }

  apagar() {
    rmSync(pastaDe(this.id), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}
