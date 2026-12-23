import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { ErroApi, sha256 } from '@repo/servidor'
import { and, eq, gt } from 'drizzle-orm'
import type { Request } from 'express'
import { db } from '../db/banco'
import { sessoes } from '../db/schema'
import { env } from '../env'

export const COOKIE_SESSAO = 'orq_sessao'
export const COOKIE_LOGIN = 'orq_login'
export const opcoesCookie = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.WEB_URL.startsWith('https'),
} as const

const PUBLICO = 'rota-publica'
/** Rota que dispensa login. */
export const Publico = () => SetMetadata(PUBLICO, true)

export type SessaoAtiva = typeof sessoes.$inferSelect
type ComSessao = Request & { sessao?: SessaoAtiva }

export const lerCookie = (cabecalho: string | undefined, nome: string) => {
  const par = cabecalho?.split('; ').find((p) => p.startsWith(`${nome}=`))
  return par ? decodeURIComponent(par.slice(nome.length + 1)) : undefined
}

export const buscarSessao = async (cookies: string | undefined) => {
  const token = lerCookie(cookies, COOKIE_SESSAO)
  if (!token) return undefined
  const [sessao] = await db
    .select()
    .from(sessoes)
    .where(and(eq(sessoes.tokenHash, sha256(token)), gt(sessoes.expiraEm, new Date())))
  return sessao
}

@Injectable()
export class GuardaSessao implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  async canActivate(contexto: ExecutionContext) {
    const req = contexto.switchToHttp().getRequest<ComSessao>()
    // Escrita vinda de outro site é recusada, além do SameSite do cookie
    const origem = req.headers.origin
    if (req.method !== 'GET' && origem && origem !== new URL(env.WEB_URL).origin)
      throw new ErroApi(403, 'origem_recusada', 'Origem não permitida.')
    if (this.reflector.getAllAndOverride<boolean>(PUBLICO, [contexto.getHandler(), contexto.getClass()]))
      return true
    req.sessao = await buscarSessao(req.headers.cookie)
    if (!req.sessao) throw new ErroApi(401, 'sem_sessao', 'Entre de novo para continuar.')
    return true
  }
}

/** Pessoa logada na rota atual. */
export const Pessoa = createParamDecorator((_: unknown, contexto: ExecutionContext) => {
  const { sessao } = contexto.switchToHttp().getRequest<ComSessao>()
  if (!sessao) throw new ErroApi(401, 'sem_sessao', 'Entre de novo para continuar.')
  return sessao
})
