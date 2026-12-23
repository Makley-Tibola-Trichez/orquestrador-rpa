import { hostname } from 'node:os'
import { type Instalacao, type MensagemDoWorker, mensagemDaApiSchema, SINAL_MS } from '@repo/models'
import { WebSocket } from 'ws'
import { z } from 'zod'
import { env } from './env'
import { varrer } from './manifestos'
import { Acompanhamento, iniciar, listarTentativas, pedirCancelamento } from './tentativas'

const VERSAO = '0.1.0'
const VARREDURA_MS = 60_000
const CICLO_MS = 300
const tokenSchema = z.object({ access_token: z.string() })

const registrar = (mensagem: string) => console.log(`${new Date().toISOString()} ${mensagem}`)

let instalacoes: Instalacao[] = varrer()
let conexao: WebSocket | undefined
let pronta = false
let falhas = 0
const tentativas = new Map(listarTentativas().map((id) => [id, new Acompanhamento(id)]))

const enviar = (mensagem: MensagemDoWorker) => {
  if (conexao?.readyState === WebSocket.OPEN) conexao.send(JSON.stringify(mensagem))
}

const obterToken = async () => {
  const credencial = `${encodeURIComponent(env.WORKER_CLIENT_ID)}:${encodeURIComponent(env.WORKER_CLIENT_SECRET)}`
  const resposta = await fetch(new URL('/token', env.AUTH_URL), {
    method: 'POST',
    headers: {
      authorization: `Basic ${Buffer.from(credencial).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials&scope=worker',
    signal: AbortSignal.timeout(10_000),
  })
  if (!resposta.ok) throw new Error(`credencial recusada (${resposta.status})`)
  return tokenSchema.parse(await resposta.json()).access_token
}

const tratar = (texto: string) => {
  const m = mensagemDaApiSchema.parse(JSON.parse(texto))
  if (m.tipo === 'ola_ok') {
    // Tudo o que não foi confirmado antes da queda é reenviado a partir da última linha gravada
    for (const [id, ate] of Object.entries(m.sequencias)) tentativas.set(id, new Acompanhamento(id, ate))
    pronta = true
    falhas = 0
    registrar(`Conectado. ${instalacoes.filter((i) => i.manifesto).length} automação(ões) nesta VM`)
  } else if (m.tipo === 'oferta') enviar({ tipo: 'aceitar', tentativaId: m.tentativaId })
  else if (m.tipo === 'iniciar') {
    const { ordem } = m
    if (tentativas.has(ordem.tentativaId)) return
    registrar(`Iniciando ${ordem.chave} (execução ${ordem.execucaoId}, tentativa ${ordem.numero})`)
    iniciar(
      ordem,
      instalacoes.find((i) => i.chave === ordem.chave),
    )
    tentativas.set(ordem.tentativaId, new Acompanhamento(ordem.tentativaId))
  } else if (m.tipo === 'cancelar') pedirCancelamento(m.tentativaId)
  else if (m.tipo === 'logs_ok') tentativas.get(m.tentativaId)?.confirmar(m.ate)
  else {
    tentativas.get(m.tentativaId)?.apagar()
    tentativas.delete(m.tentativaId)
    registrar(`Tentativa ${m.tentativaId} encerrada`)
  }
}

const conectar = async () => {
  try {
    const url = new URL('/ws/worker', env.ORQUESTRADOR_URL)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = new WebSocket(url, {
      headers: { authorization: `Bearer ${await obterToken()}` },
      handshakeTimeout: 10_000,
      maxPayload: 32 * 1024 * 1024,
    })
    conexao = socket
    // Sem o ping do servidor por muito tempo, a conexão morreu sem avisar
    let ultimoPing = Date.now()
    const vigia = setInterval(() => {
      if (Date.now() - ultimoPing > 75_000) socket.terminate()
    }, 10_000)
    socket.on('ping', () => {
      ultimoPing = Date.now()
    })
    socket.on('open', () =>
      enviar({
        tipo: 'ola',
        versao: VERSAO,
        maquina: hostname(),
        instalacoes,
        tentativas: [...tentativas.keys()],
      }),
    )
    socket.on('message', (dados) => {
      try {
        tratar(String(dados))
      } catch (erro) {
        registrar(`Mensagem não tratada: ${erro instanceof Error ? erro.message : String(erro)}`)
      }
    })
    socket.on('error', (erro) => registrar(`Conexão: ${erro.message}`))
    socket.on('close', (codigo) => {
      clearInterval(vigia)
      pronta = false
      reconectar(`desconectado (${codigo})`)
    })
  } catch (erro) {
    reconectar(erro instanceof Error ? erro.message : String(erro))
  }
}

const reconectar = (motivo: string) => {
  const espera = Math.min(30_000, 1000 * 2 ** falhas) * (0.8 + Math.random() * 0.4)
  falhas = Math.min(falhas + 1, 5)
  registrar(`${motivo}. Nova tentativa em ${Math.round(espera / 1000)} s`)
  setTimeout(() => void conectar(), espera)
}

/** Envia, em ordem, o início, os logs e o fim de cada tentativa. */
const sincronizar = () => {
  if (!pronta) return
  for (const tentativa of tentativas.values()) {
    if (tentativa.aguardando) continue
    const inicio = tentativa.inicioEnviado ? undefined : tentativa.inicio()
    if (inicio) {
      enviar({ tipo: 'iniciada', tentativaId: tentativa.id, pid: inicio.pid, em: inicio.em })
      tentativa.inicioEnviado = true
    }
    // O fim é lido antes dos logs: se já acabou, tudo o que falta está no arquivo
    const encerramento = tentativa.fim()
    const linhas = tentativa.linhas()
    if (linhas.length > 0) enviar({ tipo: 'logs', tentativaId: tentativa.id, linhas })
    else if (encerramento) enviar({ tipo: 'encerrada', tentativaId: tentativa.id, encerramento })
    else continue
    tentativa.aguardando = true
  }
}

setInterval(() => {
  try {
    sincronizar()
  } catch (erro) {
    registrar(`Falha ao ler uma tentativa: ${erro instanceof Error ? erro.message : String(erro)}`)
  }
}, CICLO_MS)
setInterval(() => pronta && enviar({ tipo: 'sinal' }), SINAL_MS)
setInterval(() => {
  const novas = varrer()
  if (JSON.stringify(novas) === JSON.stringify(instalacoes)) return
  instalacoes = novas
  registrar('As automações desta VM mudaram')
  if (pronta) enviar({ tipo: 'instalacoes', instalacoes })
}, VARREDURA_MS)

for (const { pasta, erro } of instalacoes) if (erro) registrar(`Manifesto inválido em ${pasta}: ${erro}`)
void conectar()
