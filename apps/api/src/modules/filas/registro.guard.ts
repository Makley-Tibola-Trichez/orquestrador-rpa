import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common'
import { ErroApi } from '@repo/servidor'
import type { Request } from 'express'
import { AuthClienteService } from '../autenticacao/auth-cliente.service'
import { ESCOPO_ITENS } from '../integracoes/integracoes.regras'
import { IntegracoesRepository } from '../integracoes/integracoes.repository'
import { SessaoService } from '../sessao/sessao.service'

type ComAutor = Request & { autor?: string }

/**
 * Quem pode registrar itens: uma pessoa logada, em qualquer fila, ou um sistema externo com token próprio, só
 * nas filas liberadas para ele. Uso: `@Publico()` com `@UseGuards(GuardaRegistro)`.
 */
@Injectable()
export class GuardaRegistro implements CanActivate {
  constructor(
    @Inject(AuthClienteService) private readonly auth: AuthClienteService,
    @Inject(IntegracoesRepository) private readonly integracoes: IntegracoesRepository,
    @Inject(SessaoService) private readonly sessoes: SessaoService,
  ) {}

  async canActivate(contexto: ExecutionContext) {
    const req = contexto.switchToHttp().getRequest<ComAutor>()
    const [tipo, token] = (req.headers.authorization ?? '').split(' ')
    req.autor =
      tipo === 'Bearer' && token
        ? await this.autorDoToken(token, String(req.params.id))
        : (await this.sessoes.buscar(req.headers.cookie))?.email
    if (!req.autor) throw new ErroApi(401, 'nao_autorizado', 'Entre ou envie um token válido.')
    return true
  }

  private async autorDoToken(token: string, filaId: string) {
    const dados = await this.auth.verificar(token).catch(() => undefined)
    if (!dados) return undefined
    const integracao = String(dados.scope).split(' ').includes(ESCOPO_ITENS)
      ? await this.integracoes.buscarAtivaPorCliente(String(dados.client_id))
      : undefined
    if (!integracao?.filaIds.includes(filaId))
      throw new ErroApi(403, 'fila_nao_permitida', 'Este sistema não pode registrar itens nesta fila.')
    return `integração: ${integracao.nome}`
  }
}

/** E-mail da pessoa ou nome do sistema que está registrando. */
export const Autor = createParamDecorator((_: unknown, contexto: ExecutionContext) => {
  const { autor } = contexto.switchToHttp().getRequest<ComAutor>()
  if (!autor) throw new ErroApi(401, 'nao_autorizado', 'Entre ou envie um token válido.')
  return autor
})
