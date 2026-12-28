import { Inject, Injectable } from '@nestjs/common'
import { BancoService } from '../../db/banco.service'
import { AvisosService } from '../avisos/avisos.service'
import { EventosService } from '../eventos/eventos.service'
import { ItensService } from '../filas/itens.service'
import { CicloDeVidaService } from './ciclo-de-vida.service'
import { ExecucoesRepository } from './execucoes.repository'
import { TentativasRepository } from './tentativas.repository'

const SEM_CONTATO_MS = 30 * 60_000
const FILA_MAXIMA_S = 12 * 60 * 60
const DIAS_DE_EXECUCOES = 180

/** O que acontece com execuções só pela passagem do tempo. Quem chama é o `RotinasService`. */
@Injectable()
export class PrazosService {
  private readonly ligadoEm = Date.now()

  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(ExecucoesRepository) private readonly execucoes: ExecucoesRepository,
    @Inject(TentativasRepository) private readonly tentativas: TentativasRepository,
    @Inject(CicloDeVidaService) private readonly ciclo: CicloDeVidaService,
    @Inject(EventosService) private readonly eventos: EventosService,
    @Inject(AvisosService) private readonly avisos: AvisosService,
    @Inject(ItensService) private readonly itens: ItensService,
  ) {}

  /** Descarta quem esperou demais na fila, guardando o motivo da espera. */
  async vencerFila() {
    for (const { id } of await this.execucoes.listarQueEsperaramDemais(FILA_MAXIMA_S))
      await this.banco.transacao(async () => {
        const execucao = await this.ciclo.travar(id)
        if (execucao.estado !== 'atrasada' && execucao.estado !== 'na_fila') return
        const motivo = `Esperou demais: ${execucao.motivo ?? 'sem vaga'}`
        await this.ciclo.mudarEstado(execucao, 'ignorada', motivo, 'sistema')
      })
  }

  /** VM sumida por 30 minutos: não dá mais para saber como a execução terminou. */
  async vencerSemContato() {
    // O prazo conta também a partir da subida do servidor, para não punir a queda dele
    if (Date.now() - this.ligadoEm < SEM_CONTATO_MS) return
    for (const { id } of await this.tentativas.listarSemContato(new Date(Date.now() - SEM_CONTATO_MS)))
      await this.ciclo.encerrarTentativa(id, {
        resultado: 'interrompida',
        codigoSaida: null,
        em: Date.now(),
        erro: 'A VM ficou 30 minutos sem contato',
      })
  }

  async marcarDemoradas() {
    for (const { id, nome, automacaoId, origem } of await this.execucoes.listarDemoradas())
      await this.banco.transacao(async () => {
        await this.execucoes.atualizar(id, { demorandoDesde: new Date() })
        // Numa fila, vários itens podem demorar juntos: um alerta basta
        if (origem !== 'fila' || (await this.itens.podeAlertar(automacaoId)))
          await this.eventos.registrar('execucao_demorando', `${nome} está demorando mais que o normal`, id)
        this.avisos.avisar({ recurso: 'execucoes', id })
      })
  }

  async apagarAntigas() {
    await this.execucoes.apagarAntigas(DIAS_DE_EXECUCOES)
  }
}
