import { Inject, Injectable } from '@nestjs/common'
import { BancoService } from '../../db/banco.service'
import { projetar, proximaOcorrencia } from '../../dominio/agenda'
import { CicloDeVidaService } from '../execucoes/ciclo-de-vida.service'
import { AgendamentosRepository, type LinhaAgendamento } from './agendamentos.repository'
import { BloqueiosService } from './bloqueios.service'

/**
 * Mantém registradas as execuções dos próximos dias, para que cada uma possa ser vista e pulada.
 *
 * O registro é só uma previsão: quem decide o que roda continua sendo o `GeradorService`, na hora certa.
 * Por isso ele pode ser apagado e refeito sempre que a regra, o calendário ou o cadastro mudam.
 */
@Injectable()
export class ProjecaoService {
  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(AgendamentosRepository) private readonly repositorio: AgendamentosRepository,
    @Inject(BloqueiosService) private readonly bloqueios: BloqueiosService,
    @Inject(CicloDeVidaService) private readonly ciclo: CicloDeVidaService,
  ) {}

  /** Refaz a previsão de um agendamento, mantendo puladas as que uma pessoa pulou. */
  refazer(id: string) {
    return this.banco.transacao(async () => {
      const agendamento = await this.repositorio.travar(id)
      if (!agendamento) return
      const ligado = await this.estaLigado(agendamento)
      await this.repositorio.removerRegistradas(id, !agendamento.ativo)
      if (!ligado) return

      const projecoes = await this.calcular(agendamento)
      const horarios = new Set(projecoes.map((p) => p.previstoPara.getTime()))
      // A regra mudou e este horário deixou de existir: o pulo não serve para mais nada
      const sobras = (await this.repositorio.listarPuladas(id)).filter(
        (pulada) => !horarios.has(pulada.previstoPara.getTime()),
      )
      await this.repositorio.removerPuladas(
        id,
        sobras.map((sobra) => sobra.id),
      )
      await this.ciclo.agendar(agendamento, projecoes)
    })
  }

  /** O calendário ou a automação mudou: refaz todos os agendamentos que dependem dele. */
  async refazerDe(filtro: { automacaoId: string } | { calendarioId: string }) {
    for (const id of await this.repositorio.listarComHorario(filtro)) await this.refazer(id)
  }

  /** Com o passar do tempo entram dias novos no fim da previsão. Só acrescenta. */
  async completarTodas() {
    for (const id of await this.repositorio.listarComHorario())
      await this.banco.transacao(async () => {
        const agendamento = await this.repositorio.travar(id)
        if (agendamento && (await this.estaLigado(agendamento)))
          await this.ciclo.agendar(agendamento, await this.calcular(agendamento))
      })
  }

  private async estaLigado({ ativo, automacaoId }: LinhaAgendamento) {
    return ativo && (await this.repositorio.automacaoAtiva(automacaoId))
  }

  private async calcular(agendamento: LinhaAgendamento) {
    const bloqueios = await this.bloqueios.montar(agendamento)
    const agora = new Date()
    const { proximaEm } = agendamento
    // Logo depois de uma parada a próxima ainda está no passado; o que venceu é com o gerador
    const primeira = proximaEm && proximaEm <= agora ? proximaOcorrencia(agendamento, agora) : proximaEm
    return projetar(agendamento, primeira, bloqueios, agora)
  }
}
