import {
  Body,
  type CanActivate,
  Controller,
  Delete,
  type ExecutionContext,
  Get,
  HttpCode,
  Inject,
  Injectable,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common'
import {
  idSchema,
  type UsuarioAlteracao,
  usuarioAlteracaoSchema,
  type UsuarioEntrada,
  usuarioEntradaSchema,
} from '@repo/models'
import { ErroApi, gerarHashSenha, naoEncontrado, sha256, tokenAleatorio, zod } from '@repo/servidor'
import { and, eq, ne } from 'drizzle-orm'
import type { Request } from 'express'
import { z } from 'zod'
import { db } from './banco'
import { clientes, usuarios } from './db'
import { env } from './env'
import { TokensService } from './tokens.service'

@Injectable()
class GuardaAdmin implements CanActivate {
  constructor(@Inject(TokensService) private readonly tokens: TokensService) {}

  async canActivate(contexto: ExecutionContext) {
    const [tipo, token] = (contexto.switchToHttp().getRequest<Request>().headers.authorization ?? '').split(
      ' ',
    )
    if (tipo === 'Bearer' && token && (await this.tokens.temEscopo(token, 'admin'))) return true
    throw new ErroApi(401, 'nao_autorizado', 'Token inválido ou sem o escopo necessário.')
  }
}

const publico = { id: usuarios.id, nome: usuarios.nome, email: usuarios.email, ativo: usuarios.ativo }
const clienteSchema = z.object({
  nome: z.string().min(1).max(120),
  tipo: z.enum(['worker', 'integracao']).default('worker'),
})
/** Cada tipo de cliente só consegue pedir o próprio escopo. */
const TIPOS_DE_CLIENTE = {
  worker: { prefixo: 'vm', escopo: 'worker' },
  integracao: { prefixo: 'int', escopo: 'itens:registrar' },
}

/** Administração, usada só pela API do orquestrador com o próprio Client Credentials. */
@Controller('admin')
@UseGuards(GuardaAdmin)
export class AdminController {
  @Get('usuarios')
  usuarios() {
    return db.select(publico).from(usuarios).orderBy(usuarios.nome)
  }

  @Post('usuarios')
  async criarUsuario(@Body(zod(usuarioEntradaSchema)) { senha, ...dados }: UsuarioEntrada) {
    const [usuario] = await db
      .insert(usuarios)
      .values({ ...dados, senhaHash: await gerarHashSenha(senha) })
      .returning(publico)
    return usuario
  }

  @Patch('usuarios/:id')
  async alterarUsuario(
    @Param('id', zod(idSchema)) id: string,
    @Body(zod(usuarioAlteracaoSchema)) { senha, ...dados }: UsuarioAlteracao,
  ) {
    if (dados.ativo === false) {
      const outros = await db
        .select(publico)
        .from(usuarios)
        .where(and(eq(usuarios.ativo, true), ne(usuarios.id, id)))
      if (outros.length === 0)
        throw new ErroApi(409, 'ultimo_usuario', 'Este é o único usuário ativo e não pode ser desativado.')
    }
    const [usuario] = await db
      .update(usuarios)
      .set({ id, ...dados, ...(senha ? { senhaHash: await gerarHashSenha(senha) } : {}) })
      .where(eq(usuarios.id, id))
      .returning(publico)
    if (!usuario) throw naoEncontrado('Usuário')
    return usuario
  }

  @Post('clientes')
  async criarCliente(@Body(zod(clienteSchema)) { nome, tipo }: z.infer<typeof clienteSchema>) {
    const clientSecret = tokenAleatorio()
    const { prefixo, escopo } = TIPOS_DE_CLIENTE[tipo]
    const clientId = `${prefixo}-${crypto.randomUUID()}`
    await db
      .insert(clientes)
      .values({ id: clientId, nome, segredoHash: sha256(clientSecret), escopos: [escopo] })
    return { clientId, clientSecret }
  }

  @Post('clientes/:id/segredo')
  async trocarSegredo(@Param('id') id: string) {
    this.protegerApi(id)
    const clientSecret = tokenAleatorio()
    const [cliente] = await db
      .update(clientes)
      .set({ segredoHash: sha256(clientSecret) })
      .where(eq(clientes.id, id))
      .returning({ id: clientes.id })
    if (!cliente) throw naoEncontrado('Cliente')
    return { clientId: id, clientSecret }
  }

  @Delete('clientes/:id')
  @HttpCode(204)
  async removerCliente(@Param('id') id: string) {
    this.protegerApi(id)
    await db.delete(clientes).where(eq(clientes.id, id))
  }

  private protegerApi(id: string) {
    if (id === env.AUTH_CLIENT_ID)
      throw new ErroApi(409, 'protegido', 'O cliente da API não pode ser alterado.')
  }
}
