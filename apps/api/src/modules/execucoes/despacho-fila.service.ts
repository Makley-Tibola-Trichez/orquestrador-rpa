import { Inject, Injectable, Logger } from '@nestjs/common'
import { BancoService } from '../../db/banco.service'
import { ConexoesService } from '../conexoes/conexoes.service'
import { escolherFila } from '../filas/itens.regras'
import { ItensRepository } from '../filas/itens.repository'
import { ItensService } from '../filas/itens.service'
import { CicloDeVidaService } from './ciclo-de-vida.service'
import { DespachoRepository, type FilaPronta } from './despacho.repository'
import { type Ocupacao, OcupacaoService } from './ocupacao.service'
import { TentativasRepository } from './tentativas.repository'

/** Itens lidos de cada fila por rodada, no máximo. */
const LOTE_POR_FILA = 200

/**
 * Entrega os itens das filas às VMs. É separado do `DespachoService`: tem o próprio ritmo e a própria cota em
 * cada VM, então uma fila com milhares de itens não atrasa uma execução agendada.
 *
 * Um item só vira execução quando existe vaga. A partir daí segue o caminho das outras: oferta, aceite e
 * ordem (`DespachoService.autorizar`), log, tempo limite e cancelamento.
 */
@Injectable()
export class DespachoFilaService {
  private readonly log = new Logger('DespachoFila')
  private rodando = false
  private pedido = false
  /** Em que ordem as filas receberam vaga, para o rodízio entre as de mesma prioridade. */
  private readonly ultimaVez = new Map<string, number>()
  private vez = 0

  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(DespachoRepository) private readonly repositorio: DespachoRepository,
    @Inject(OcupacaoService) private readonly ocupacoes: OcupacaoService,
    @Inject(TentativasRepository) private readonly tentativas: TentativasRepository,
    @Inject(CicloDeVidaService) private readonly ciclo: CicloDeVidaService,
    @Inject(ItensRepository) private readonly itens: ItensRepository,
    @Inject(ItensService) private readonly cicloDosItens: ItensService,
    @Inject(ConexoesService) private readonly conexoes: ConexoesService,
  ) {}

  /** Uma rodada por vez: pedidos feitos durante a rodada viram uma única repetição. Nunca lança erro. */
  async despachar() {
    this.pedido = true
    if (this.rodando) return
    this.rodando = true
    try {
      while (this.pedido) {
        this.pedido = false
        await this.rodada()
      }
    } catch (erro) {
      this.log.error(erro)
    } finally {
      this.rodando = false
    }
  }

  private async rodada() {
    const prontas = await this.repositorio.listarFilasProntas()
    if (prontas.length === 0) return
    const conectadas = new Set(this.conexoes.prontas().map(([id]) => id))
    const vms = (await this.repositorio.listarVmsAtivas()).filter(
      (vm) => conectadas.has(vm.id) && !vm.pausado,
    )
    const ocupacao = await this.ocupacoes.medir('fila')

    const candidatas = await Promise.all(
      prontas.map(async (fila) => {
        const permitidas = vms
          .filter((vm) => vm.poolId === fila.poolId)
          .filter((vm) => fila.vmIds.length === 0 || fila.vmIds.includes(vm.id))
          .map((vm) => vm.id)
        const vagas = permitidas.reduce(
          (soma, id) => soma + Math.max(0, fila.limitePorVm - ocupacao.de(id)),
          0,
        )
        const proximos =
          vagas > 0 ? await this.itens.listarProximos(fila.id, Math.min(vagas, LOTE_POR_FILA)) : []
        return { fila, permitidas, proximos }
      }),
    )

    for (;;) {
      const escolhida = escolherFila(
        candidatas.flatMap(({ fila, permitidas, proximos }) => {
          const [item] = proximos
          const vmId = this.escolherVm(fila, permitidas, ocupacao)
          if (!item || !vmId) return []
          return [
            {
              fila,
              proximos,
              vmId,
              prioridade: item.prioridade,
              ultimaVez: this.ultimaVez.get(fila.id) ?? 0,
            },
          ]
        }),
      )
      const item = escolhida?.proximos.shift()
      if (!escolhida || !item) return
      if (!(await this.entregar(item.id, escolhida.fila, escolhida.vmId))) continue
      ocupacao.ocupar(escolhida.vmId, escolhida.fila.id)
      this.ultimaVez.set(escolhida.fila.id, (this.vez += 1))
    }
  }

  /** A VM permitida menos ocupada, se ainda houver vaga nela e na automação. */
  private escolherVm(fila: FilaPronta, permitidas: string[], ocupacao: Ocupacao) {
    if (fila.limite !== null && ocupacao.de(fila.id) >= fila.limite) return undefined
    return permitidas
      .filter((id) => ocupacao.de(id) < fila.limitePorVm)
      .toSorted((a, b) => ocupacao.de(a) - ocupacao.de(b))[0]
  }

  /** Reserva o item, cria a execução e avisa a VM, tudo ou nada. */
  private entregar(itemId: string, fila: FilaPronta, workerId: string) {
    return this.banco.transacao(async () => {
      const item = await this.itens.travarDisponivel(itemId)
      if (!item) return false
      const execucao = await this.ciclo.criarDoItem(fila.agendamentoId, item, workerId)
      const tentativa = await this.tentativas.inserir({ execucaoId: execucao.id, workerId, numero: 1 })
      if (!tentativa) throw new Error('A tentativa do item não foi gravada')
      await this.cicloDosItens.entregar(item, execucao.id)
      this.banco.aoConfirmar(() =>
        this.conexoes.enviar(workerId, { tipo: 'oferta', tentativaId: tentativa.id }),
      )
      return true
    })
  }
}
