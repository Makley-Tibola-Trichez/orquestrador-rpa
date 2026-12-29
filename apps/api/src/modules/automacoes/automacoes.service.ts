import { Inject, Injectable } from '@nestjs/common'
import type { AutomacaoEntrada, Parametros, TipoAutomacao } from '@repo/models'
import { ErroApi, naoEncontrado } from '@repo/servidor'
import { BancoService } from '../../db/banco.service'
import { AgendamentosService } from '../agendamentos/agendamentos.service'
import { ProjecaoService } from '../agendamentos/projecao.service'
import { AuditoriaService } from '../auditoria/auditoria.service'
import { DespachoFilaService } from '../execucoes/despacho-fila.service'
import { AutomacoesRepository } from './automacoes.repository'

@Injectable()
export class AutomacoesService {
  constructor(
    @Inject(AutomacoesRepository) private readonly repositorio: AutomacoesRepository,
    @Inject(AuditoriaService) private readonly auditoria: AuditoriaService,
    @Inject(ProjecaoService) private readonly projecao: ProjecaoService,
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(AgendamentosService) private readonly agendamentos: AgendamentosService,
    @Inject(DespachoFilaService) private readonly despachoFila: DespachoFilaService,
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
    return this.banco.transacao(async () => {
      const { vmIds, ...cadastro } = this.limpar(dados)
      const criada = await this.repositorio.inserir(cadastro)
      if (!criada) throw new Error('A automação não foi gravada')
      await this.prepararTipo(criada.id, cadastro, vmIds)
      await this.auditoria.registrar(autor, 'automacao.criar', dados.nome)
      return criada
    })
  }

  async alterar(id: string, dados: AutomacaoEntrada, autor: string) {
    const alterado = await this.banco.transacao(async () => {
      const atual = await this.repositorio.travar(id)
      if (!atual) throw naoEncontrado('Automação')
      if (atual.tipo !== dados.tipo) await this.trocarTipo(id, atual.tipo, dados.tipo)
      const { vmIds, ...cadastro } = this.limpar(dados)
      const linha = await this.repositorio.atualizar(id, cadastro)
      await this.prepararTipo(id, cadastro, vmIds)
      await this.auditoria.registrar(autor, 'automacao.alterar', dados.nome)
      return linha
    })
    void this.despachoFila.despachar()
    await this.projecao.refazerDe({ automacaoId: id })
    return alterado
  }

  /** Botão "Executar" das automações do tipo execução. */
  async executar(id: string, parametros: Parametros | undefined, autor: string) {
    const automacao = await this.obter(id)
    const agendamento = await this.repositorio.buscarAgendamentoTecnico(id)
    if (automacao.tipo !== 'execucao' || !agendamento)
      throw new ErroApi(409, 'tipo_nao_permite', 'Só automações do tipo Execução rodam por aqui.')
    if (!automacao.ativo) throw new ErroApi(409, 'inativa', 'Esta automação está desativada.')
    return this.agendamentos.executarTecnico(agendamento.id, parametros, autor)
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

  /** Apaga o que não vale para o tipo escolhido, para um valor esquecido não voltar a valer depois. */
  private limpar(dados: AutomacaoEntrada): AutomacaoEntrada {
    if (dados.tipo === 'fila') return dados
    const semFila = { ...dados, vmIds: [], repetirInterrompida: false }
    return dados.tipo === 'agendada' ? { ...semFila, poolId: null, prioridade: 0 } : semFila
  }

  /** Execução e fila têm o pool na própria automação e um agendamento que só o sistema usa. */
  private async prepararTipo(id: string, dados: Omit<AutomacaoEntrada, 'vmIds'>, vmIds: string[]) {
    const { tipo, poolId, nome, prioridade } = dados
    if (tipo === 'agendada' || !poolId) return
    await this.repositorio.gravarAgendamentoTecnico(id, nome, poolId, prioridade)
    if (tipo !== 'fila') return
    const vms = [...new Set(vmIds)]
    if (vms.length > 0 && (await this.repositorio.contarVmsDoPool(vms, poolId)) !== vms.length)
      throw new ErroApi(400, 'vm_de_outro_pool', 'Escolha só VMs do pool da automação.', {
        vmIds: 'Há VM de outro pool',
      })
    await this.repositorio.gravarFila(id, vms)
  }

  private async trocarTipo(id: string, de: TipoAutomacao, para: TipoAutomacao) {
    if (de === 'agendada' && (await this.repositorio.temAgendamentos(id)))
      throw new ErroApi(
        409,
        'tem_agendamentos',
        'Exclua os agendamentos desta automação antes de trocar o tipo.',
      )
    if (de === 'fila' || para === 'fila') {
      // O histórico de execuções comuns e o de itens não se misturam na mesma automação
      const temHistorico =
        (await this.repositorio.temExecucoes(id)) || (de === 'fila' && (await this.repositorio.temItens(id)))
      if (temHistorico)
        throw new ErroApi(
          409,
          'tem_historico',
          'Esta automação já tem histórico e não pode entrar ou sair do tipo Fila. Crie outra.',
        )
    }
    if (de === 'fila') await this.repositorio.removerFila(id)
    if (para === 'agendada') await this.repositorio.arquivarAgendamentoTecnico(id)
  }
}
