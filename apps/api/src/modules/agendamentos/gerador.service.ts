import { Inject, Injectable } from '@nestjs/common'
import { BancoService } from '../../db/banco.service'
import { avaliarDia, type Bloqueios, proximaOcorrencia, separarPerdidas } from '../../dominio/agenda'
import { CicloDeVidaService } from '../execucoes/ciclo-de-vida.service'
import { AgendamentosRepository, type LinhaAgendamento } from './agendamentos.repository'
import { BloqueiosService } from './bloqueios.service'

const AGENDAMENTOS_POR_VEZ = 200
const MAX_VENCIDAS = 20_000
const MAX_REGISTRADAS = 20

/** Transforma agendamentos vencidos em execuções. Chamado a cada segundo pelo `RotinasService`. */
@Injectable()
export class GeradorService {
  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(AgendamentosRepository) private readonly repositorio: AgendamentosRepository,
    @Inject(BloqueiosService) private readonly bloqueios: BloqueiosService,
    @Inject(CicloDeVidaService) private readonly ciclo: CicloDeVidaService,
  ) {}

  async gerarVencidas() {
    for (const { id } of await this.repositorio.listarVencidos(AGENDAMENTOS_POR_VEZ))
      await this.banco.transacao(() => this.processar(id))
    // As adiadas não caem num horário da regra, por isso são colocadas na fila à parte
    for (const { agendamentoId, previstoPara } of await this.repositorio.listarAdiadasVencidas())
      await this.banco.transacao(async () => {
        const agendamento = await this.repositorio.travar(agendamentoId)
        if (agendamento?.ativo)
          await this.ciclo.criar(agendamento, {
            origem: 'agendada',
            previstoPara: new Date(previstoPara),
          })
      })
  }

  private async processar(id: string) {
    const agendamento = await this.repositorio.travar(id)
    const agora = new Date()
    // Pode ter sido pausado ou editado entre a consulta e a trava
    if (!agendamento?.ativo || !agendamento.proximaEm || agendamento.proximaEm > agora) return

    // 1. Lista tudo o que venceu desde a última vez. Normalmente é uma; depois de uma queda, várias.
    const { vencidas, proxima } = this.listarVencidas(agendamento, agendamento.proximaEm, agora)
    // 2. Separa o que ainda vale rodar do que se perdeu, conforme a regra do agendamento.
    const { rodar, descartadas } = separarPerdidas(
      vencidas,
      agora,
      agendamento.politicaPerdidas,
      agendamento.toleranciaMin,
    )
    // 3. As perdidas viram histórico; as outras passam pelo calendário e entram na fila.
    for (const previstoPara of descartadas.slice(-MAX_REGISTRADAS))
      await this.ciclo.criar(agendamento, {
        origem: 'agendada',
        previstoPara,
        ignorar: 'Perdida: o servidor estava fora do ar',
      })
    const bloqueios = await this.bloqueios.montar(agendamento)
    for (const previstoPara of rodar) await this.criarConformeCalendario(agendamento, previstoPara, bloqueios)
    // Numa parada longa só as últimas perdidas viram histórico. O resto não pode ficar registrado para rodar.
    await this.repositorio.removerRegistradasVencidas(id, agora)
    // 4. Marca a próxima. Está na mesma transação: não há como gerar duas vezes nem perder uma.
    await this.repositorio.atualizar(id, { proximaEm: proxima })
  }

  private listarVencidas(agendamento: LinhaAgendamento, primeira: Date, agora: Date) {
    const vencidas: Date[] = []
    let proxima: Date | null = primeira
    while (proxima && proxima <= agora && vencidas.length < MAX_VENCIDAS) {
      vencidas.push(proxima)
      proxima = proximaOcorrencia(agendamento, proxima)
    }
    // Atingiu o máximo e ainda está no passado: pula direto para o futuro
    if (proxima && proxima <= agora) proxima = proximaOcorrencia(agendamento, agora)
    return { vencidas, proxima }
  }

  private async criarConformeCalendario(
    agendamento: LinhaAgendamento,
    previstoPara: Date,
    bloqueios: Bloqueios,
  ) {
    const avaliacao = avaliarDia(previstoPara, agendamento.fuso, bloqueios)
    if (avaliacao.situacao === 'executa') {
      await this.ciclo.criar(agendamento, { origem: 'agendada', previstoPara })
      return
    }
    // O dia bloqueado também é registrado, para a tela explicar por que não rodou
    const adiada = avaliacao.situacao === 'adiada'
    await this.ciclo.criar(agendamento, {
      origem: 'agendada',
      previstoPara,
      ignorar: adiada ? `${avaliacao.motivo}. Adiada para o próximo dia útil` : avaliacao.motivo,
    })
    // Normalmente já está registrada; se não estiver, registra agora
    if (adiada)
      await this.ciclo.agendar(agendamento, [{ previstoPara: avaliacao.para, adiadaDe: previstoPara }])
  }
}
