import { Injectable } from '@nestjs/common'
import { cifrar, decifrar } from '@repo/servidor'
import { createLocalJWKSet, exportJWK, generateKeyPair, importJWK, jwtVerify, SignJWT, type JWK } from 'jose'
import { db } from './banco'
import { chaves } from './db'
import { env } from './env'

export const AUDIENCIA = 'orquestrador'
export const VALIDADE_S = 600

@Injectable()
export class TokensService {
  private kid = ''
  private publica: JWK = {}
  private privada?: Awaited<ReturnType<typeof importJWK>>

  async preparar() {
    let [chave] = await db.select().from(chaves).limit(1)
    if (!chave) {
      const par = await generateKeyPair('ES256', { extractable: true })
      const kid = crypto.randomUUID()
      const publica = { ...(await exportJWK(par.publicKey)), kid, alg: 'ES256', use: 'sig' }
      const privadaCifrada = cifrar(JSON.stringify(await exportJWK(par.privateKey)), env.CHAVE_CIFRA)
      ;[chave] = await db.insert(chaves).values({ id: kid, publica, privadaCifrada }).returning()
    }
    if (!chave) throw new Error('Não foi possível criar a chave de assinatura')
    this.kid = chave.id
    this.publica = chave.publica as JWK
    this.privada = await importJWK(
      JSON.parse(decifrar(chave.privadaCifrada, env.CHAVE_CIFRA)) as JWK,
      'ES256',
    )
  }

  jwks() {
    return { keys: [this.publica] }
  }

  assinar(sub: string, clienteId: string, escopos: string[], extras: Record<string, string> = {}) {
    if (!this.privada) throw new Error('Chave de assinatura não carregada')
    return new SignJWT({ ...extras, client_id: clienteId, scope: escopos.join(' ') })
      .setProtectedHeader({ alg: 'ES256', kid: this.kid })
      .setIssuer(env.AUTH_URL)
      .setAudience(AUDIENCIA)
      .setSubject(sub)
      .setIssuedAt()
      .setExpirationTime(`${VALIDADE_S}s`)
      .sign(this.privada)
  }

  async temEscopo(token: string, escopo: string) {
    try {
      const { payload } = await jwtVerify(token, createLocalJWKSet(this.jwks()), {
        issuer: env.AUTH_URL,
        audience: AUDIENCIA,
      })
      return String(payload.scope).split(' ').includes(escopo)
    } catch {
      return false
    }
  }
}
