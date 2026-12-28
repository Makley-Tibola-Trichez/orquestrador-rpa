import { Inject, Injectable } from '@nestjs/common'
import type { Usuario, UsuarioAlteracao, UsuarioEntrada } from '@repo/models'
import { ErroApi } from '@repo/servidor'
import { AuditoriaService } from '../auditoria/auditoria.service'
import { AuthClienteService } from '../autenticacao/auth-cliente.service'
import type { SessaoAtiva } from '../sessao/sessao.guard'
import { SessaoService } from '../sessao/sessao.service'

/** Não tem repositório: o cadastro mora no serviço de autenticação, e aqui é só a passagem. */
@Injectable()
export class UsuariosService {
  constructor(
    @Inject(AuthClienteService) private readonly auth: AuthClienteService,
    @Inject(SessaoService) private readonly sessoes: SessaoService,
    @Inject(AuditoriaService) private readonly auditoria: AuditoriaService,
  ) {}

  listar() {
    return this.auth.admin<Usuario[]>('GET', 'usuarios')
  }

  async criar(dados: UsuarioEntrada, autor: SessaoAtiva) {
    const usuario = await this.auth.admin<Usuario>('POST', 'usuarios', dados)
    await this.auditoria.registrar(autor.email, 'usuario.criar', usuario.email)
    return usuario
  }

  async alterar(id: string, dados: UsuarioAlteracao, autor: SessaoAtiva) {
    const proprio = id === autor.usuarioId
    if (dados.ativo === false && proprio)
      throw new ErroApi(409, 'proprio_usuario', 'Você não pode desativar o próprio usuário.')
    const usuario = await this.auth.admin<Usuario>('PATCH', `usuarios/${id}`, dados)
    await this.auditoria.registrar(autor.email, 'usuario.alterar', usuario.email)
    // Desativar ou trocar a senha derruba quem está logado com ela, menos quem fez a própria troca
    if ((dados.ativo === false || dados.senha) && !proprio) await this.sessoes.encerrarDoUsuario(id)
    return usuario
  }
}
