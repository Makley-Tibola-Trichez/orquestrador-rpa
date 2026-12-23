import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common'
import {
  idSchema,
  type Sessao,
  type Usuario,
  type UsuarioAlteracao,
  usuarioAlteracaoSchema,
  type UsuarioEntrada,
  usuarioEntradaSchema,
} from '@repo/models'
import { ErroApi, iguais, sha256, tokenAleatorio, zod } from '@repo/servidor'
import { eq } from 'drizzle-orm'
import type { Request, Response } from 'express'
import { z } from 'zod'
import { auditar, db } from '../db/banco'
import { sessoes } from '../db/schema'
import { env } from '../env'
import { AvisosService } from '../operacao/avisos.service'
import { AuthClienteService } from './auth-cliente.service'
import {
  COOKIE_LOGIN,
  COOKIE_SESSAO,
  lerCookie,
  opcoesCookie,
  Pessoa,
  Publico,
  type SessaoAtiva,
} from './sessao'

const DURACAO_MS = 12 * 60 * 60_000
const RETORNO = `${env.WEB_URL}/api/sessao/retorno`
const loginSchema = z.object({ state: z.string(), verifier: z.string(), destino: z.string() })
const pessoaSchema = z.object({ sub: z.uuid(), nome: z.string(), email: z.string() })
// Só caminho interno: evita usar o login para mandar a pessoa a outro site
const destinoSchema = z.object({
  destino: z
    .string()
    .regex(/^\/(?![/\\])/)
    .catch('/'),
})

@Controller('sessao')
export class SessaoController {
  constructor(
    @Inject(AuthClienteService) private readonly auth: AuthClienteService,
    @Inject(AvisosService) private readonly avisos: AvisosService,
  ) {}

  @Get()
  atual(@Pessoa() p: SessaoAtiva): Sessao {
    return { id: p.usuarioId, nome: p.nome, email: p.email }
  }

  @Publico()
  @Get('entrar')
  entrar(@Query(zod(destinoSchema)) { destino }: z.infer<typeof destinoSchema>, @Res() res: Response) {
    const login = { state: tokenAleatorio(), verifier: tokenAleatorio(), destino }
    res.cookie(COOKIE_LOGIN, JSON.stringify(login), {
      ...opcoesCookie,
      path: '/api/sessao',
      maxAge: 10 * 60_000,
    })
    const url = new URL('/authorize', env.AUTH_URL)
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: env.AUTH_CLIENT_ID,
      redirect_uri: RETORNO,
      state: login.state,
      code_challenge: sha256(login.verifier),
      code_challenge_method: 'S256',
    }).toString()
    res.redirect(url.href)
  }

  @Publico()
  @Get('retorno')
  async retorno(@Query() query: Record<string, unknown>, @Req() req: Request, @Res() res: Response) {
    const cookie = lerCookie(req.headers.cookie, COOKIE_LOGIN)
    const login = cookie ? loginSchema.safeParse(JSON.parse(cookie)).data : undefined
    // Login antigo ou aberto em outra aba: recomeça em vez de mostrar um erro
    if (!login || !iguais(String(query.state), login.state)) return res.redirect(`${env.WEB_URL}/`)
    const dados = await this.auth.trocarCodigo(String(query.code), login.verifier, RETORNO)
    const pessoa = pessoaSchema.parse(dados)
    const token = tokenAleatorio()
    await db.insert(sessoes).values({
      tokenHash: sha256(token),
      usuarioId: pessoa.sub,
      nome: pessoa.nome,
      email: pessoa.email,
      expiraEm: new Date(Date.now() + DURACAO_MS),
    })
    res.clearCookie(COOKIE_LOGIN, { ...opcoesCookie, path: '/api/sessao' })
    res.cookie(COOKIE_SESSAO, token, { ...opcoesCookie, path: '/', maxAge: DURACAO_MS })
    return res.redirect(`${env.WEB_URL}${login.destino}`)
  }

  @Delete()
  @HttpCode(204)
  async sair(@Pessoa() p: SessaoAtiva, @Res({ passthrough: true }) res: Response) {
    await db.delete(sessoes).where(eq(sessoes.tokenHash, p.tokenHash))
    this.avisos.desconectar({ tokenHash: p.tokenHash })
    res.clearCookie(COOKIE_SESSAO, { ...opcoesCookie, path: '/' })
  }
}

/** O cadastro mora no serviço de autenticação; aqui é só a passagem para a tela. */
@Controller('usuarios')
export class UsuariosController {
  constructor(
    @Inject(AuthClienteService) private readonly auth: AuthClienteService,
    @Inject(AvisosService) private readonly avisos: AvisosService,
  ) {}

  @Get()
  listar() {
    return this.auth.admin<Usuario[]>('GET', 'usuarios')
  }

  @Post()
  async criar(@Body(zod(usuarioEntradaSchema)) dados: UsuarioEntrada, @Pessoa() p: SessaoAtiva) {
    const usuario = await this.auth.admin<Usuario>('POST', 'usuarios', dados)
    await auditar(p.email, 'usuario.criar', usuario.email)
    return usuario
  }

  @Patch(':id')
  async alterar(
    @Param('id', zod(idSchema)) id: string,
    @Body(zod(usuarioAlteracaoSchema)) dados: UsuarioAlteracao,
    @Pessoa() p: SessaoAtiva,
  ) {
    if (dados.ativo === false && id === p.usuarioId)
      throw new ErroApi(409, 'proprio_usuario', 'Você não pode desativar o próprio usuário.')
    const usuario = await this.auth.admin<Usuario>('PATCH', `usuarios/${id}`, dados)
    await auditar(p.email, 'usuario.alterar', usuario.email)
    // Desativar ou trocar a senha derruba quem está logado com ela, menos quem fez a própria troca
    if ((dados.ativo === false || dados.senha) && id !== p.usuarioId) {
      await db.delete(sessoes).where(eq(sessoes.usuarioId, id))
      this.avisos.desconectar({ usuarioId: id })
    }
    return usuario
  }
}
