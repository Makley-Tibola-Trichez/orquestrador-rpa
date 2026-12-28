import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { ErroApi } from '@repo/servidor'
import type { Request } from 'express'
import type { sessoes } from '../../db/schema'
import { env } from '../../env'
import { SessaoService } from './sessao.service'

const PUBLICO = 'rota-publica'
/** Rota que dispensa login. */
export const Publico = () => SetMetadata(PUBLICO, true)

export type SessaoAtiva = typeof sessoes.$inferSelect
type ComSessao = Request & { sessao?: SessaoAtiva }

/** Roda antes de toda rota: confere a origem e exige login, menos nas rotas com `@Publico()`. */
@Injectable()
export class GuardaSessao implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(SessaoService) private readonly sessoes: SessaoService,
  ) {}

  async canActivate(contexto: ExecutionContext) {
    const req = contexto.switchToHttp().getRequest<ComSessao>()
    // Escrita vinda de outro site é recusada, além do SameSite do cookie
    const origem = req.headers.origin
    if (req.method !== 'GET' && origem && origem !== new URL(env.WEB_URL).origin)
      throw new ErroApi(403, 'origem_recusada', 'Origem não permitida.')
    if (this.reflector.getAllAndOverride<boolean>(PUBLICO, [contexto.getHandler(), contexto.getClass()]))
      return true
    req.sessao = await this.sessoes.buscar(req.headers.cookie)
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
