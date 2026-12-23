import type { IncomingMessage, Server } from 'node:http'
import type { Duplex } from 'node:stream'
import { Logger, type INestApplication } from '@nestjs/common'
import { and, eq } from 'drizzle-orm'
import { WebSocketServer } from 'ws'
import { db } from './db/banco'
import { workers } from './db/schema'
import { env } from './env'
import { AvisosService } from './operacao/avisos.service'
import { AuthClienteService } from './sessao/auth-cliente.service'
import { buscarSessao } from './sessao/sessao'
import { WorkersGateway } from './workers/workers.gateway'

const VERIFICACAO_MS = 30_000

const recusar = (socket: Duplex, status: string) => {
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`)
}

/** `/ws/worker` (VMs, com token no cabeçalho) e `/ws/painel` (navegador, com o cookie da sessão). */
export const ligarSockets = (app: INestApplication) => {
  const log = new Logger('Sockets')
  const doWorker = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 * 1024 })
  const doPainel = new WebSocketServer({ noServer: true, maxPayload: 1024 })
  const auth = app.get(AuthClienteService)
  const gateway = app.get(WorkersGateway)
  const avisos = app.get(AvisosService)

  const conectarWorker = async (req: IncomingMessage, socket: Duplex, cabeca: Buffer) => {
    const [tipo, token] = (req.headers.authorization ?? '').split(' ')
    const dados = tipo === 'Bearer' && token ? await auth.verificar(token).catch(() => undefined) : undefined
    const [vm] =
      dados?.scope === 'worker'
        ? await db
            .select()
            .from(workers)
            .where(and(eq(workers.clientId, String(dados.client_id)), eq(workers.ativo, true)))
        : []
    if (!vm) return recusar(socket, '401 Unauthorized')
    doWorker.handleUpgrade(req, socket, cabeca, (ws) => gateway.conectar(ws, vm))
  }

  const conectarPainel = async (req: IncomingMessage, socket: Duplex, cabeca: Buffer) => {
    const sessao =
      req.headers.origin === new URL(env.WEB_URL).origin ? await buscarSessao(req.headers.cookie) : undefined
    if (!sessao) return recusar(socket, '401 Unauthorized')
    doPainel.handleUpgrade(req, socket, cabeca, (ws) => {
      ws.on('error', () => ws.terminate())
      avisos.registrar(ws, sessao)
    })
  }

  const servidor = app.getHttpServer() as Server
  servidor.on('upgrade', (req: IncomingMessage, socket: Duplex, cabeca: Buffer) => {
    socket.on('error', () => socket.destroy())
    const { pathname } = new URL(req.url ?? '/', 'http://interno')
    const rota = { '/ws/worker': conectarWorker, '/ws/painel': conectarPainel }[pathname]
    if (!rota) return recusar(socket, '404 Not Found')
    rota(req, socket, cabeca).catch((erro: unknown) => {
      log.error(erro)
      recusar(socket, '500 Internal Server Error')
    })
  })

  // Conexão que não responde ao ping está morta, mesmo que o sistema ainda não saiba
  const aguardando = new Set<object>()
  const relogio = setInterval(() => {
    for (const ws of [...doWorker.clients, ...doPainel.clients]) {
      if (aguardando.delete(ws)) {
        ws.terminate()
        continue
      }
      aguardando.add(ws)
      ws.once('pong', () => aguardando.delete(ws))
      ws.ping()
    }
  }, VERIFICACAO_MS)
  servidor.on('close', () => clearInterval(relogio))
}
