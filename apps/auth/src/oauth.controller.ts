import { Body, Controller, Get, Header, HttpCode, Inject, Post, Query, Req, Res } from '@nestjs/common'
import { conferirSenha, ErroApi, gerarHashSenha, iguais, sha256, tokenAleatorio, zod } from '@repo/servidor'
import { and, eq, gt, lt } from 'drizzle-orm'
import type { Request, Response } from 'express'
import { z } from 'zod'
import { db } from './banco'
import { clientes, codigos, usuarios } from './db'
import { env } from './env'
import { paginaLogin } from './pagina-login'
import { TokensService, VALIDADE_S } from './tokens.service'

const pedidoSchema = z.object({
  response_type: z.literal('code'),
  client_id: z.string(),
  redirect_uri: z.url(),
  state: z.string().min(16).max(200),
  code_challenge: z.string().length(43),
  code_challenge_method: z.literal('S256'),
})
const entradaSchema = pedidoSchema.extend({ email: z.string().max(200), senha: z.string().max(200) })
const tokenSchema = z.discriminatedUnion('grant_type', [
  z.object({
    grant_type: z.literal('authorization_code'),
    code: z.string(),
    redirect_uri: z.string(),
    code_verifier: z.string().min(43).max(128),
  }),
  z.object({ grant_type: z.literal('client_credentials'), scope: z.string().optional() }),
])

const JANELA_MS = 15 * 60_000
const MAX_FALHAS = 8
// Conferida quando o e-mail não existe, para o tempo de resposta não revelar quem tem conta
const hashFalso = gerarHashSenha(tokenAleatorio())

@Controller()
export class OAuthController {
  private readonly falhas = new Map<string, { total: number; ate: number }>()

  constructor(@Inject(TokensService) private readonly tokens: TokensService) {}

  @Get('.well-known/oauth-authorization-server')
  metadados() {
    return {
      issuer: env.AUTH_URL,
      authorization_endpoint: `${env.AUTH_URL}/authorize`,
      token_endpoint: `${env.AUTH_URL}/token`,
      jwks_uri: `${env.AUTH_URL}/jwks`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'client_credentials'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['client_secret_basic'],
    }
  }

  @Get('jwks')
  jwks() {
    return this.tokens.jwks()
  }

  @Get('saude')
  saude() {
    return { ok: true }
  }

  @Get('authorize')
  async formulario(@Query(zod(pedidoSchema)) pedido: z.infer<typeof pedidoSchema>, @Res() res: Response) {
    await this.validarPedido(pedido)
    this.enviarPagina(res, 200, pedido)
  }

  @Post('authorize')
  async entrar(
    @Body(zod(entradaSchema)) { email, senha, ...pedido }: z.infer<typeof entradaSchema>,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    await this.validarPedido(pedido)
    const conta = email.trim().toLowerCase()
    const chaves = [`email:${conta}`, `ip:${req.ip}`]
    if (chaves.some((chave) => this.bloqueado(chave)))
      return this.enviarPagina(res, 429, pedido, 'Muitas tentativas. Aguarde 15 minutos.', email)

    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.email, conta))
    const senhaCorreta = await conferirSenha(senha, usuario?.senhaHash ?? (await hashFalso))
    if (!usuario?.ativo || !senhaCorreta) {
      for (const chave of chaves) this.registrarFalha(chave)
      return this.enviarPagina(res, 401, pedido, 'E-mail ou senha incorretos.', email)
    }
    this.falhas.delete(`email:${conta}`)

    const codigo = tokenAleatorio()
    await db.delete(codigos).where(lt(codigos.expiraEm, new Date()))
    await db.insert(codigos).values({
      hash: sha256(codigo),
      clienteId: pedido.client_id,
      usuarioId: usuario.id,
      redirecionamento: pedido.redirect_uri,
      desafio: pedido.code_challenge,
      expiraEm: new Date(Date.now() + 60_000),
    })
    const destino = new URL(pedido.redirect_uri)
    destino.searchParams.set('code', codigo)
    destino.searchParams.set('state', pedido.state)
    return res.redirect(303, destino.href)
  }

  @Post('token')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async token(@Body(zod(tokenSchema)) corpo: z.infer<typeof tokenSchema>, @Req() req: Request) {
    const cliente = await this.autenticarCliente(req)
    if (corpo.grant_type === 'client_credentials') {
      const pedidos = corpo.scope?.split(' ').filter(Boolean) ?? cliente.escopos
      if (pedidos.some((escopo) => !cliente.escopos.includes(escopo)))
        throw new ErroApi(400, 'invalid_scope', 'Escopo não permitido para este cliente.')
      return this.resposta(await this.tokens.assinar(cliente.id, cliente.id, pedidos), pedidos)
    }

    // O delete com retorno garante o uso único mesmo com pedidos simultâneos
    const [codigo] = await db
      .delete(codigos)
      .where(and(eq(codigos.hash, sha256(corpo.code)), gt(codigos.expiraEm, new Date())))
      .returning()
    if (
      !codigo ||
      codigo.clienteId !== cliente.id ||
      codigo.redirecionamento !== corpo.redirect_uri ||
      !iguais(codigo.desafio, sha256(corpo.code_verifier))
    )
      throw new ErroApi(400, 'invalid_grant', 'Código inválido ou expirado.')
    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.id, codigo.usuarioId))
    if (!usuario?.ativo) throw new ErroApi(400, 'invalid_grant', 'Usuário inativo.')
    const token = await this.tokens.assinar(usuario.id, cliente.id, ['pessoa'], {
      nome: usuario.nome,
      email: usuario.email,
    })
    return this.resposta(token, ['pessoa'])
  }

  private resposta(token: string, escopos: string[]) {
    return { access_token: token, token_type: 'Bearer', expires_in: VALIDADE_S, scope: escopos.join(' ') }
  }

  private async autenticarCliente(req: Request) {
    const [tipo, valor] = (req.headers.authorization ?? '').split(' ')
    const [id, segredo] =
      tipo === 'Basic' && valor
        ? Buffer.from(valor, 'base64').toString('utf8').split(':').map(decodeURIComponent)
        : []
    const [cliente] = id ? await db.select().from(clientes).where(eq(clientes.id, id)) : []
    if (!cliente?.ativo || !segredo || !iguais(cliente.segredoHash, sha256(segredo)))
      throw new ErroApi(401, 'invalid_client', 'Cliente ou segredo inválido.')
    return cliente
  }

  private async validarPedido(pedido: z.infer<typeof pedidoSchema>) {
    const [cliente] = await db.select().from(clientes).where(eq(clientes.id, pedido.client_id))
    if (!cliente?.ativo || !cliente.redirecionamentos.includes(pedido.redirect_uri))
      throw new ErroApi(400, 'invalid_request', 'Cliente ou endereço de retorno inválido.')
  }

  private enviarPagina(
    res: Response,
    status: number,
    pedido: z.infer<typeof pedidoSchema>,
    erro?: string,
    email?: string,
  ) {
    const origem = new URL(pedido.redirect_uri).origin
    res
      .status(status)
      .set({
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${origem}; frame-ancestors 'none'; base-uri 'none'`,
      })
      .send(paginaLogin(pedido, erro, email))
  }

  private bloqueado(chave: string) {
    const falha = this.falhas.get(chave)
    if (falha && falha.ate < Date.now()) this.falhas.delete(chave)
    return (this.falhas.get(chave)?.total ?? 0) >= MAX_FALHAS
  }

  private registrarFalha(chave: string) {
    if (this.falhas.size > 10_000) this.falhas.clear()
    this.falhas.set(chave, { total: (this.falhas.get(chave)?.total ?? 0) + 1, ate: Date.now() + JANELA_MS })
  }
}
