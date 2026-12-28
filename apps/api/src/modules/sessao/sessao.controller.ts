import { Controller, Delete, Get, HttpCode, Inject, Query, Req, Res } from '@nestjs/common'
import type { Sessao } from '@repo/models'
import { iguais, zod } from '@repo/servidor'
import type { Request, Response } from 'express'
import { z } from 'zod'
import { env } from '../../env'
import { COOKIE_LOGIN, COOKIE_SESSAO, lerCookie, opcoesCookie } from './sessao.cookies'
import { Pessoa, Publico, type SessaoAtiva } from './sessao.guard'
import { DURACAO_MS, SessaoService } from './sessao.service'

const CAMINHO_LOGIN = '/api/sessao'
const loginSchema = z.object({ state: z.string(), verifier: z.string(), destino: z.string() })
// Só caminho interno: evita usar o login para mandar a pessoa a outro site
const destinoSchema = z.object({
  destino: z
    .string()
    .regex(/^\/(?![/\\])/)
    .catch('/'),
})

@Controller('sessao')
export class SessaoController {
  constructor(@Inject(SessaoService) private readonly servico: SessaoService) {}

  @Get()
  atual(@Pessoa() p: SessaoAtiva): Sessao {
    return { id: p.usuarioId, nome: p.nome, email: p.email }
  }

  @Publico()
  @Get('entrar')
  entrar(@Query(zod(destinoSchema)) { destino }: z.infer<typeof destinoSchema>, @Res() res: Response) {
    const { login, url } = this.servico.prepararLogin(destino)
    res.cookie(COOKIE_LOGIN, JSON.stringify(login), {
      ...opcoesCookie,
      path: CAMINHO_LOGIN,
      maxAge: 10 * 60_000,
    })
    res.redirect(url)
  }

  @Publico()
  @Get('retorno')
  async retorno(@Query() query: Record<string, unknown>, @Req() req: Request, @Res() res: Response) {
    const cookie = lerCookie(req.headers.cookie, COOKIE_LOGIN)
    const login = cookie ? loginSchema.safeParse(JSON.parse(cookie)).data : undefined
    // Login antigo ou aberto em outra aba: recomeça em vez de mostrar um erro
    if (!login || !iguais(String(query.state), login.state)) return res.redirect(`${env.WEB_URL}/`)
    const token = await this.servico.concluirLogin(String(query.code), login.verifier)
    res.clearCookie(COOKIE_LOGIN, { ...opcoesCookie, path: CAMINHO_LOGIN })
    res.cookie(COOKIE_SESSAO, token, { ...opcoesCookie, path: '/', maxAge: DURACAO_MS })
    return res.redirect(`${env.WEB_URL}${login.destino}`)
  }

  @Delete()
  @HttpCode(204)
  async sair(@Pessoa() p: SessaoAtiva, @Res({ passthrough: true }) res: Response) {
    await this.servico.sair(p.tokenHash)
    res.clearCookie(COOKIE_SESSAO, { ...opcoesCookie, path: '/' })
  }
}
