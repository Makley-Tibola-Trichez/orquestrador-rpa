import { Inject, Injectable } from '@nestjs/common'
import type { CredencialIntegracao, IntegracaoEntrada } from '@repo/models'
import { naoEncontrado } from '@repo/servidor'
import { BancoService } from '../../db/banco.service'
import { env } from '../../env'
import { AuditoriaService } from '../auditoria/auditoria.service'
import { AuthClienteService } from '../autenticacao/auth-cliente.service'
import { IntegracoesRepository } from './integracoes.repository'

type Credencial = Pick<CredencialIntegracao, 'clientId' | 'clientSecret'>
const ENDERECO = { orquestradorUrl: env.WEB_URL }

/** Sistemas externos que registram itens, cada um com a própria credencial e as filas que pode usar. */
@Injectable()
export class IntegracoesService {
  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(IntegracoesRepository) private readonly repositorio: IntegracoesRepository,
    @Inject(AuthClienteService) private readonly auth: AuthClienteService,
    @Inject(AuditoriaService) private readonly auditoria: AuditoriaService,
  ) {}

  listar() {
    return this.repositorio.listar()
  }

  /** A credencial nasce no serviço de autenticação; se o cadastro falhar aqui, ela é desfeita lá. */
  async criar({ filaIds, ...dados }: IntegracaoEntrada, autor: string): Promise<CredencialIntegracao> {
    const credencial = await this.auth.admin<Credencial>('POST', 'clientes', {
      nome: dados.nome,
      tipo: 'integracao',
    })
    try {
      return await this.banco.transacao(async () => {
        const criada = await this.repositorio.inserir({ ...dados, clientId: credencial.clientId })
        if (!criada) throw naoEncontrado('Integração')
        await this.repositorio.substituirFilas(criada.id, [...new Set(filaIds)])
        await this.auditoria.registrar(autor, 'integracao.criar', dados.nome)
        return { id: criada.id, ...credencial, ...ENDERECO }
      })
    } catch (erro) {
      await this.auth.admin('DELETE', `clientes/${credencial.clientId}`)
      throw erro
    }
  }

  /** Vale no próximo pedido, mesmo com um token já emitido: as filas são conferidas no banco a cada registro. */
  alterar(id: string, { filaIds, ...dados }: IntegracaoEntrada, autor: string) {
    return this.banco.transacao(async () => {
      const alterada = await this.repositorio.atualizar(id, dados)
      if (!alterada) throw naoEncontrado('Integração')
      await this.repositorio.substituirFilas(id, [...new Set(filaIds)])
      await this.auditoria.registrar(autor, 'integracao.alterar', dados.nome)
      return alterada
    })
  }

  async trocarSegredo(id: string, autor: string): Promise<CredencialIntegracao> {
    const { clientId, nome } = await this.obter(id)
    const credencial = await this.auth.admin<Credencial>('POST', `clientes/${clientId}/segredo`)
    await this.auditoria.registrar(autor, 'integracao.trocar_segredo', nome)
    return { id, ...credencial, ...ENDERECO }
  }

  async remover(id: string, autor: string) {
    const { clientId, nome } = await this.obter(id)
    await this.repositorio.remover(id)
    await this.auth.admin('DELETE', `clientes/${clientId}`)
    await this.auditoria.registrar(autor, 'integracao.remover', nome)
  }

  private async obter(id: string) {
    const integracao = await this.repositorio.buscar(id)
    if (!integracao) throw naoEncontrado('Integração')
    return integracao
  }
}
