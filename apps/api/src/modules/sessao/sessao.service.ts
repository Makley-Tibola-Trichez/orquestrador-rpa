import { Inject, Injectable } from '@nestjs/common'
import { sha256, tokenAleatorio } from '@repo/servidor'
import { z } from 'zod'
import { env } from '../../env'
import { AuthClienteService } from '../autenticacao/auth-cliente.service'
import { AUTH_PUBLICO } from '../autenticacao/enderecos'
import { AvisosService } from '../avisos/avisos.service'
import { COOKIE_SESSAO, lerCookie } from './sessao.cookies'
import { SessaoRepository } from './sessao.repository'

export const DURACAO_MS = 12 * 60 * 60_000
const RETORNO = `${env.WEB_URL}/api/sessao/retorno`
const pessoaSchema = z.object({ sub: z.uuid(), nome: z.string(), email: z.string() })

/**
 * Login pelo serviço de autenticação (OAuth2, Authorization Code com PKCE).
 *
 *   1. `prepararLogin`: a pessoa é enviada à tela de login, em `/auth`;
 *   2. ela volta com um código, que `concluirLogin` troca pela identidade;
 *   3. a API cria a própria sessão. O navegador guarda só um cookie, e o banco só o hash dele.
 */
@Injectable()
export class SessaoService {
  constructor(
    @Inject(AuthClienteService) private readonly auth: AuthClienteService,
    @Inject(SessaoRepository) private readonly repositorio: SessaoRepository,
    @Inject(AvisosService) private readonly avisos: AvisosService,
  ) {}

  prepararLogin(destino: string) {
    const login = { state: tokenAleatorio(), verifier: tokenAleatorio(), destino }
    const url = new URL(`${AUTH_PUBLICO}/authorize`)
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: env.AUTH_CLIENT_ID,
      redirect_uri: RETORNO,
      state: login.state,
      code_challenge: sha256(login.verifier),
      code_challenge_method: 'S256',
    }).toString()
    return { login, url: url.href }
  }

  /** Devolve o token que vai no cookie. */
  async concluirLogin(codigo: string, verifier: string) {
    const pessoa = pessoaSchema.parse(await this.auth.trocarCodigo(codigo, verifier, RETORNO))
    const token = tokenAleatorio()
    await this.repositorio.inserir({
      tokenHash: sha256(token),
      usuarioId: pessoa.sub,
      nome: pessoa.nome,
      email: pessoa.email,
      expiraEm: new Date(Date.now() + DURACAO_MS),
    })
    return token
  }

  async buscar(cookies: string | undefined) {
    const token = lerCookie(cookies, COOKIE_SESSAO)
    return token ? this.repositorio.buscarValida(sha256(token)) : undefined
  }

  async sair(tokenHash: string) {
    await this.repositorio.remover(tokenHash)
    this.avisos.desconectar({ tokenHash })
  }

  /** Derruba todos os acessos de uma pessoa. */
  async encerrarDoUsuario(usuarioId: string) {
    await this.repositorio.removerDoUsuario(usuarioId)
    this.avisos.desconectar({ usuarioId })
  }

  apagarVencidas() {
    return this.repositorio.removerVencidas()
  }
}
