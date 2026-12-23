import { type ChildProcess, spawn } from 'node:child_process'
import { existsSync, openSync, renameSync, writeFileSync, writeSync } from 'node:fs'
import { join } from 'node:path'
import type { Readable } from 'node:stream'
import { text } from 'node:stream/consumers'
import { StringDecoder } from 'node:string_decoder'
import type { Encerramento, LinhaWorker } from '@repo/models'
import { entrarNoJob } from './job-windows'
import { ARQUIVOS, tarefaSchema } from './tarefa'

// Um processo por tentativa, solto do worker: reiniciar o worker não derruba a automação.

const MAX_LINHA = 16_000
const MAX_TOTAL = 50 * 1024 * 1024
const ESPERA_COOPERATIVA_MS = 30_000
const ESPERA_MORTE_MS = 15_000

const tarefa = tarefaSchema.parse(JSON.parse(await text(process.stdin)))
const caminho = (arquivo: keyof typeof ARQUIVOS) => join(tarefa.pasta, ARQUIVOS[arquivo])
const gravar = (arquivo: 'inicio' | 'fim', dados: unknown) => {
  writeFileSync(`${caminho(arquivo)}.tmp`, JSON.stringify(dados))
  renameSync(`${caminho(arquivo)}.tmp`, caminho(arquivo))
}

const segredos = tarefa.ocultar
  .flatMap((segredo) => segredo.split(/\r?\n/))
  .filter((parte) => parte.length >= 4)
  .toSorted((a, b) => b.length - a.length)
const ocultar = (linha: string) =>
  segredos.reduce((texto, segredo) => texto.replaceAll(segredo, '******'), linha)

const arquivoLogs = openSync(caminho('logs'), 'a')
let sequencia = 0
let total = 0
const registrar = (n: LinhaWorker['n'], linha: string) => {
  if (total > MAX_TOTAL && n !== 'sistema') return
  let t = ocultar(linha)
  if (t.length > MAX_LINHA) t = `${t.slice(0, MAX_LINHA)} [linha cortada]`
  total += Buffer.byteLength(t)
  writeSync(arquivoLogs, `${JSON.stringify({ s: sequencia, em: Date.now(), n, t } satisfies LinhaWorker)}\n`)
  sequencia += 1
  if (total > MAX_TOTAL && n !== 'sistema')
    registrar('sistema', 'Limite de 50 MB de log atingido; o resto foi descartado')
}

const lerLinhas = (fluxo: Readable, nivel: 'info' | 'erro') => {
  const decodificador = new StringDecoder('utf8')
  let resto = ''
  fluxo.on('data', (pedaco: Buffer) => {
    const partes = (resto + decodificador.write(pedaco)).split('\n')
    resto = partes.pop() ?? ''
    for (const parte of partes) registrar(nivel, parte.replace(/\r$/, ''))
    // Saída sem quebra de linha não pode crescer sem limite na memória
    if (resto.length > MAX_LINHA * 4) {
      registrar(nivel, resto)
      resto = ''
    }
  })
  return () => {
    resto += decodificador.end()
    if (resto) registrar(nivel, resto)
    resto = ''
  }
}

const matarArvore = (processo: ChildProcess) => {
  if (process.platform === 'win32' && processo.pid)
    spawn('taskkill.exe', ['/PID', String(processo.pid), '/T', '/F'], {
      windowsHide: true,
      stdio: 'ignore',
    }).on('error', () => processo.kill('SIGKILL'))
  else processo.kill('SIGKILL')
}

const encerrar = (fim: Omit<Encerramento, 'em'>): never => {
  gravar('fim', { ...fim, em: Date.now() } satisfies Encerramento)
  // Ao sair, o Job Object fecha e o Windows encerra o que tiver sobrado (navegador, subprocesso)
  process.exit(0)
}

process.on('uncaughtException', (erro) =>
  encerrar({ resultado: 'interrompida', codigoSaida: null, erro: `Falha no executor: ${erro.message}` }),
)

if (process.platform === 'win32' && !entrarNoJob())
  registrar('sistema', 'Job Object indisponível: processos soltos podem continuar abertos após o fim')

writeFileSync(caminho('pulso'), '')
setInterval(() => writeFileSync(caminho('pulso'), String(Date.now())), 5000).unref()

const filho = spawn(tarefa.executavel, tarefa.argumentos, {
  cwd: tarefa.diretorio,
  env: tarefa.ambiente,
  shell: false,
  windowsHide: !tarefa.mostrarJanela,
  stdio: ['ignore', 'pipe', 'pipe'],
})
filho.on('error', (erro) => {
  gravar('inicio', { executorPid: process.pid, pid: null, em: Date.now() })
  encerrar({ resultado: 'falhou', codigoSaida: null, erro: `Não foi possível iniciar: ${erro.message}` })
})
gravar('inicio', { executorPid: process.pid, pid: filho.pid ?? null, em: Date.now() })
const finais = [lerLinhas(filho.stdout, 'info'), lerLinhas(filho.stderr, 'erro')]

let forcado: 'cancelada' | 'tempo_esgotado' | undefined
const forcar = (motivo: 'cancelada' | 'tempo_esgotado', mensagem: string) => {
  if (forcado) return
  forcado = motivo
  registrar('sistema', mensagem)
  matarArvore(filho)
  setTimeout(
    () =>
      encerrar({
        resultado: 'interrompida',
        codigoSaida: null,
        erro: 'O Windows não confirmou o encerramento',
      }),
    ESPERA_MORTE_MS,
  )
}

setTimeout(
  () => forcar('tempo_esgotado', `Tempo limite de ${tarefa.tempoLimiteS / 60} min atingido`),
  tarefa.tempoLimiteS * 1000,
)
const vigia = setInterval(() => {
  if (!existsSync(caminho('cancelar'))) return
  clearInterval(vigia)
  if (!tarefa.cooperativo) return forcar('cancelada', 'Cancelamento pedido')
  registrar('sistema', 'Cancelamento pedido; aguardando a automação encerrar')
  setTimeout(() => forcar('cancelada', 'A automação não encerrou em 30 s'), ESPERA_COOPERATIVA_MS)
}, 500)

filho.on('exit', (codigo) => {
  const concluir = () => {
    for (const finalizar of finais) finalizar()
    const resultado = forcado ?? (codigo === 0 ? 'concluida' : 'falhou')
    encerrar({ resultado, codigoSaida: codigo, erro: null })
  }
  // Um processo órfão pode segurar a saída aberta: espera só um pouco pelo que falta ler
  const prazo = setTimeout(concluir, 2000)
  filho.on('close', () => {
    clearTimeout(prazo)
    concluir()
  })
})
