import { Inject, Injectable } from '@nestjs/common'
import type { AutomacaoEntrada } from '@repo/models'
import { naoEncontrado } from '@repo/servidor'
import { ProjecaoService } from '../agendamentos/projecao.service'
import { AuditoriaService } from '../auditoria/auditoria.service'
import { AutomacoesRepository } from './automacoes.repository'

@Injectable()
export class AutomacoesService {
  constructor(
    @Inject(AutomacoesRepository) private readonly repositorio: AutomacoesRepository,
    @Inject(AuditoriaService) private readonly auditoria: AuditoriaService,
    @Inject(ProjecaoService) private readonly projecao: ProjecaoService,
  ) {}

  listar() {
    return this.repositorio.listar()
  }

  async obter(id: string) {
    const automacao = await this.repositorio.buscar(id)
    if (!automacao) throw naoEncontrado('Automação')
    return automacao
  }

  /** O cadastro define o que roda nas VMs, por isso criar e alterar ficam registrados na auditoria. */
  async criar(dados: AutomacaoEntrada, autor: string) {
    const criada = await this.repositorio.inserir(dados)
    await this.auditoria.registrar(autor, 'automacao.criar', dados.nome)
    return criada
  }

  async alterar(id: string, dados: AutomacaoEntrada, autor: string) {
    const alterado = await this.repositorio.atualizar(id, dados)
    if (!alterado) throw naoEncontrado('Automação')
    await this.auditoria.registrar(autor, 'automacao.alterar', dados.nome)
    await this.projecao.refazerDe({ automacaoId: id })
    return alterado
  }

  /** Registro em uso é recusado pelo banco (chave estrangeira) e chega à tela como erro 409. */
  remover(id: string) {
    return this.repositorio.remover(id)
  }

  listarSegredos(id: string) {
    return this.repositorio.listarSegredos(id)
  }

  /** Só os segredos vinculados são enviados à VM quando a automação roda. */
  async vincularSegredos(id: string, segredoIds: string[], autor: string) {
    await this.repositorio.substituirSegredos(id, [...new Set(segredoIds)])
    await this.auditoria.registrar(autor, 'segredo.vincular', id)
  }
}
