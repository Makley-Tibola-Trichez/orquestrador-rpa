import { type IncomingMessage, request, type ServerResponse } from 'node:http'
import { type INestApplication, Logger } from '@nestjs/common'
import type { ApiErro } from '@repo/models'
import { AUTH_INTERNO } from './enderecos'

const PRAZO_MS = 10_000

/** Só o que o OAuth2 precisa. O resto, como `/admin`, não existe para quem está fora. */
const ROTAS_PUBLICAS = new Set([
  'GET /authorize',
  'POST /authorize',
  'POST /token',
  'GET /jwks',
  'GET /.well-known/oauth-authorization-server',
])

const recusar = (res: ServerResponse, status: number, code: string, message: string) => {
  if (res.headersSent) return res.destroy()
  const corpo: ApiErro = { error: { code, message } }
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  return res.end(JSON.stringify(corpo))
}

const cabecalhosParaDentro = (req: IncomingMessage) => {
  // O cookie da sessão do orquestrador não interessa à autenticação
  const { cookie: _cookie, host: _host, connection: _connection, ...cabecalhos } = req.headers
  const caminho = [req.headers['x-forwarded-for'], req.socket.remoteAddress].filter(Boolean).join(', ')
  return { ...cabecalhos, 'x-forwarded-for': caminho }
}

/**
 * Gateway da autenticação: tudo que chega em `/auth/...` é repassado ao serviço interno e a resposta volta
 * sem mudança. O navegador e as VMs só conhecem o endereço da API.
 *
 * Para trocar a forma de autenticação, este arquivo e o `AuthClienteService` são os dois pontos de contato.
 */
export const ligarGatewayDeAutenticacao = (app: INestApplication) => {
  const log = new Logger('Gateway')
  app.use('/auth', (req: IncomingMessage, res: ServerResponse) => {
    const { pathname, search } = new URL(req.url ?? '/', AUTH_INTERNO)
    if (!ROTAS_PUBLICAS.has(`${req.method} ${pathname}`))
      return recusar(res, 404, 'nao_encontrado', 'Endereço não encontrado.')

    const interno = request(
      `${AUTH_INTERNO}${pathname}${search}`,
      { method: req.method, headers: cabecalhosParaDentro(req), timeout: PRAZO_MS },
      (resposta) => {
        res.writeHead(resposta.statusCode ?? 502, resposta.headers)
        resposta.pipe(res)
      },
    )
    interno.on('timeout', () => interno.destroy(new Error('sem resposta')))
    interno.on('error', (erro) => {
      // Quem pediu desistiu: não há para quem responder
      if (res.destroyed) return
      log.error(erro)
      recusar(res, 503, 'autenticacao_fora', 'O serviço de autenticação está fora do ar.')
    })
    res.on('close', () => interno.destroy())
    return req.pipe(interno)
  })
}
