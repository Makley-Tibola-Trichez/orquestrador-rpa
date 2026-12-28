import { Inject, Injectable } from '@nestjs/common'
import type { Encerramento, LinhaWorker, MensagemDoWorker } from '@repo/models'
import { BancoService } from '../../db/banco.service'
import { AvisosService } from '../avisos/avisos.service'
import { ConexoesService } from '../conexoes/conexoes.service'
import { EventosService } from '../eventos/eventos.service'
import { CicloDeVidaService } from '../execucoes/ciclo-de-vida.service'
import { DespachoService } from '../execucoes/despacho.service'
import { ExecucoesRepository } from '../execucoes/execucoes.repository'
import { LogsRepository } from '../execucoes/logs.repository'
import { type LinhaTentativa, TentativasRepository } from '../execucoes/tentativas.repository'
import { lerSinais } from './sinais'
import { type LinhaVm, WorkersRepository } from './workers.repository'

type Apresentacao = Extract<MensagemDoWorker, { tipo: 'ola' }>

/** O que fazer com cada mensagem que chega de uma VM. */
@Injectable()
export class MensagensService {
  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(WorkersRepository) private readonly workers: WorkersRepository,
    @Inject(ExecucoesRepository) private readonly execucoes: ExecucoesRepository,
    @Inject(TentativasRepository) private readonly tentativas: TentativasRepository,
    @Inject(LogsRepository) private readonly logs: LogsRepository,
    @Inject(CicloDeVidaService) private readonly ciclo: CicloDeVidaService,
    @Inject(DespachoService) private readonly despacho: DespachoService,
    @Inject(EventosService) private readonly eventos: EventosService,
    @Inject(ConexoesService) private readonly conexoes: ConexoesService,
    @Inject(AvisosService) private readonly avisos: AvisosService,
  ) {}

  async sinal(vm: LinhaVm) {
    await this.workers.atualizar(vm.id, { ultimoSinalEm: new Date() })
  }

  /**
   * Primeira mensagem de toda conexão. A VM diz quais tentativas tem em mãos, e isso é comparado com o
   * que o servidor acha que está rodando. Só depois dessa conferência ela volta a receber execuções.
   */
  async apresentacao(vm: LinhaVm, ola: Apresentacao) {
    const informadas = new Set(ola.tentativas)
    const abertas = await this.tentativas.listarAbertasDaVm(vm.id)
    for (const { tentativa } of abertas)
      if (!informadas.has(tentativa.id)) await this.resolverDesaparecida(tentativa)

    await this.registrarChegada(vm, ola)
    const conexao = this.conexoes.obter(vm.id)
    if (conexao) {
      for (const id of informadas) conexao.vivas.add(id)
      conexao.pronta = true
    }
    // A VM reenvia os logs a partir da última linha que o servidor gravou
    const sequencias = await this.logs.ultimasSequencias([...informadas])
    this.conexoes.enviar(vm.id, { tipo: 'ola_ok', sequencias })
    // Cancelamento pedido enquanto a VM estava fora
    for (const { tentativa, estado } of abertas)
      if (estado === 'cancelando' && informadas.has(tentativa.id))
        this.conexoes.enviar(vm.id, { tipo: 'cancelar', tentativaId: tentativa.id })
    void this.despacho.despachar()
  }

  async aceite(vm: LinhaVm, tentativaId: string) {
    await this.despacho.autorizar(vm.id, tentativaId)
  }

  async inicio(vm: LinhaVm, tentativaId: string, pid: number | null, em: Date) {
    const tentativa = await this.tentativas.buscarDaVm(tentativaId, vm.id)
    if (tentativa) await this.ciclo.iniciarTentativa(tentativaId, tentativa.execucaoId, pid, em)
  }

  async linhasDeLog(vm: LinhaVm, tentativaId: string, linhas: LinhaWorker[]) {
    const ultima = linhas.at(-1)
    if (!ultima) return
    const tentativa = await this.tentativas.buscarDaVm(tentativaId, vm.id)
    if (tentativa) {
      await this.logs.inserir(
        linhas.map((l) => ({
          execucaoId: tentativa.execucaoId,
          tentativaId,
          sequencia: l.s,
          em: new Date(l.em),
          nivel: l.n,
          texto: l.t,
        })),
      )
      await this.aplicarSinais(tentativa, linhas)
      this.avisos.avisar({ recurso: 'logs', id: tentativaId })
    }
    // Confirma mesmo se a tentativa não existe mais, senão a VM reenviaria para sempre
    this.conexoes.enviar(vm.id, { tipo: 'logs_ok', tentativaId, ate: ultima.s })
  }

  async encerramento(vm: LinhaVm, tentativaId: string, fim: Encerramento) {
    if (await this.tentativas.buscarDaVm(tentativaId, vm.id))
      await this.ciclo.encerrarTentativa(tentativaId, fim)
    this.conexoes.obter(vm.id)?.vivas.delete(tentativaId)
    // Só depois desta confirmação a VM apaga os arquivos da tentativa
    this.conexoes.enviar(vm.id, { tipo: 'encerrada_ok', tentativaId })
    void this.despacho.despachar()
  }

  /** O servidor achava que estava rodando, mas a VM não conhece a tentativa. */
  private resolverDesaparecida(tentativa: LinhaTentativa) {
    return this.banco.transacao(async () => {
      // Sem registro em disco na VM, o processo nunca começou: é seguro repassar
      if (!tentativa.iniciadaEm) {
        const execucao = await this.ciclo.travar(tentativa.execucaoId)
        await this.ciclo.devolver(execucao, tentativa.id, 'A ordem não chegou à VM')
        return
      }
      await this.ciclo.encerrarTentativa(tentativa.id, {
        resultado: 'interrompida',
        codigoSaida: null,
        em: Date.now(),
        erro: 'A VM reconectou sem esta execução',
      })
    })
  }

  private registrarChegada(vm: LinhaVm, { versao, maquina }: Apresentacao) {
    return this.banco.transacao(async () => {
      const antes = await this.workers.travar(vm.id)
      await this.workers.atualizar(vm.id, {
        versao,
        maquina,
        ultimoSinalEm: new Date(),
        offlineAvisado: false,
      })
      // Na primeira conexão da vida não há "voltou"
      if (antes?.offlineAvisado && antes.ultimoSinalEm)
        await this.eventos.registrar('vm_online', `${vm.nome} voltou a ficar online`)
      this.avisos.avisar({ recurso: 'workers', id: vm.id })
    })
  }

  private async aplicarSinais(tentativa: LinhaTentativa, linhas: LinhaWorker[]) {
    const { commit, ...andamento } = lerSinais(linhas)
    if (commit) await this.tentativas.atualizar(tentativa.id, { commit })
    const mudou = Object.keys(andamento).length > 0
    const execucao = mudou ? await this.execucoes.atualizar(tentativa.execucaoId, andamento) : undefined
    if (!mudou && !commit) return
    const recurso = execucao?.origem === 'fila' ? 'filas' : 'execucoes'
    this.avisos.avisar({ recurso, id: tentativa.execucaoId })
  }
}
