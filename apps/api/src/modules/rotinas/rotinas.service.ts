import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common'
import { GeradorService } from '../agendamentos/gerador.service'
import { ProjecaoService } from '../agendamentos/projecao.service'
import { AlertasService } from '../alertas/alertas.service'
import { EventosService } from '../eventos/eventos.service'
import { DespachoFilaService } from '../execucoes/despacho-fila.service'
import { DespachoService } from '../execucoes/despacho.service'
import { PrazosService } from '../execucoes/prazos.service'
import { ItensService } from '../filas/itens.service'
import { SessaoService } from '../sessao/sessao.service'
import { WorkersService } from '../workers/workers.service'

/**
 * Relógio do sistema. Aqui só está *quando* cada coisa acontece; *o que* acontece fica no serviço de cada
 * módulo. É o melhor lugar para começar a ler e entender o que roda sozinho.
 */
@Injectable()
export class RotinasService implements OnApplicationShutdown {
  private readonly log = new Logger('Rotinas')
  private readonly relogios: NodeJS.Timeout[] = []

  constructor(
    @Inject(GeradorService) private readonly gerador: GeradorService,
    @Inject(ProjecaoService) private readonly projecao: ProjecaoService,
    @Inject(DespachoService) private readonly despacho: DespachoService,
    @Inject(DespachoFilaService) private readonly despachoFila: DespachoFilaService,
    @Inject(ItensService) private readonly itens: ItensService,
    @Inject(PrazosService) private readonly prazos: PrazosService,
    @Inject(WorkersService) private readonly workers: WorkersService,
    @Inject(AlertasService) private readonly alertas: AlertasService,
    @Inject(EventosService) private readonly eventos: EventosService,
    @Inject(SessaoService) private readonly sessoes: SessaoService,
  ) {}

  iniciar() {
    this.repetir(1000, async () => {
      await this.gerador.gerarVencidas()
      await this.despacho.despachar()
    })
    // Filas e alertas têm relógio próprio: uma fila grande ou um webhook lento não atrasa os agendamentos
    this.repetir(1000, () => this.despachoFila.despachar())
    this.repetir(5000, () => this.alertas.enviarPendentes())
    this.repetir(5000, async () => {
      await this.despacho.vencerOfertas()
      await this.workers.conferirPresenca()
    })
    this.repetir(15_000, async () => {
      await this.prazos.vencerFila()
      await this.prazos.vencerSemContato()
      await this.prazos.marcarDemoradas()
    })
    // Uma vez ao ligar, para agendamentos criados antes de existir o registro antecipado
    this.projecao.completarTodas().catch((erro: unknown) => this.log.error(erro))
    this.repetir(60 * 60_000, async () => {
      await this.projecao.completarTodas()
      await this.prazos.apagarAntigas()
      await this.itens.apagarConteudos()
      await this.eventos.apagarAntigos()
      await this.sessoes.apagarVencidas()
    })
  }

  onApplicationShutdown() {
    for (const relogio of this.relogios) clearInterval(relogio)
  }

  /** Uma rodada lenta não encavala com a próxima, e um erro não para o relógio. */
  private repetir(ms: number, tarefa: () => Promise<void>) {
    let ocupada = false
    this.relogios.push(
      setInterval(() => {
        if (ocupada) return
        ocupada = true
        tarefa()
          .catch((erro: unknown) => this.log.error(erro))
          .finally(() => {
            ocupada = false
          })
      }, ms),
    )
  }
}
