import { Injectable, Logger } from '@nestjs/common'
import type { ApiErro } from '@repo/models'
import { ErroApi } from '@repo/servidor'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { z } from 'zod'
import { env } from '../../env'
import { AUTH_INTERNO, AUTH_PUBLICO } from './enderecos'

const tokenSchema = z.object({ access_token: z.string(), expires_in: z.number() })
const basico = `Basic ${Buffer.from(`${encodeURIComponent(env.AUTH_CLIENT_ID)}:${encodeURIComponent(env.AUTH_CLIENT_SECRET)}`).toString('base64')}`

/** Cliente OAuth2 do serviço de autenticação. Trocar de provedor mexe só aqui. */
@Injectable()
export class AuthClienteService {
  private readonly log = new Logger('AuthCliente')
  private readonly jwks = createRemoteJWKSet(new URL('/jwks', AUTH_INTERNO))
  private proprio?: { token: string; ate: number }

  async verificar(token: string) {
    const { payload } = await jwtVerify(token, this.jwks, { issuer: AUTH_PUBLICO, audience: 'orquestrador' })
    return payload
  }

  async trocarCodigo(code: string, verifier: string, redirect: string) {
    const corpo = { grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirect }
    return this.verificar((await this.pedirToken(corpo)).access_token)
  }

  async admin<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
    if (!this.proprio || this.proprio.ate < Date.now()) {
      const t = await this.pedirToken({ grant_type: 'client_credentials', scope: 'admin' })
      this.proprio = { token: t.access_token, ate: Date.now() + (t.expires_in - 30) * 1000 }
    }
    const resposta = await this.buscar(`/admin/${caminho}`, {
      method: metodo,
      headers: { authorization: `Bearer ${this.proprio.token}`, 'content-type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    if (resposta.status === 204) return undefined as T
    const dados: unknown = await resposta.json()
    if (!resposta.ok) {
      const { error } = dados as ApiErro
      throw new ErroApi(
        resposta.status === 401 ? 502 : resposta.status,
        error.code,
        error.message,
        error.details,
      )
    }
    return dados as T
  }

  private async pedirToken(corpo: Record<string, string>) {
    const resposta = await this.buscar('/token', {
      method: 'POST',
      headers: { authorization: basico, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(corpo).toString(),
    })
    if (!resposta.ok) throw new ErroApi(401, 'login_recusado', 'O serviço de autenticação recusou o pedido.')
    return tokenSchema.parse(await resposta.json())
  }

  private async buscar(caminho: string, opcoes: RequestInit) {
    try {
      return await fetch(new URL(caminho, AUTH_INTERNO), { ...opcoes, signal: AbortSignal.timeout(10_000) })
    } catch (erro) {
      this.log.error(erro)
      throw new ErroApi(503, 'autenticacao_fora', 'O serviço de autenticação está fora do ar.')
    }
  }
}
