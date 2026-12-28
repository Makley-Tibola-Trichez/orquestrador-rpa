import { Inject, Injectable } from '@nestjs/common'
import type { FiltroExecucoes } from '@repo/models'
import { ErroApi, naoEncontrado } from '@repo/servidor'
import { BancoService } from '../../db/banco.service'
import { CicloDeVidaService } from './ciclo-de-vida.service'
import { DespachoService } from './despacho.service'
import { ExecucoesRepository } from './execucoes.repository'
import { LogsRepository } from './logs.repository'
import { TentativasRepository } from './tentativas.repository'

const LINHAS_POR_LOTE = 5000

/** O que a tela pede sobre execuções: consultar, cancelar e rodar de novo. */
@Injectable()
export class ExecucoesService {
  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(ExecucoesRepository) private readonly execucoes: ExecucoesRepository,
    @Inject(TentativasRepository) private readonly tentativas: TentativasRepository,
    @Inject(LogsRepository) private readonly logs: LogsRepository,
    @Inject(CicloDeVidaService) private readonly ciclo: CicloDeVidaService,
    @Inject(DespachoService) private readonly despacho: DespachoService,
  ) {}

  async listar(filtro: FiltroExecucoes) {
    const pagina = await this.execucoes.listar(filtro)
    return { ...pagina, pagina: filtro.pagina, porPagina: filtro.porPagina }
  }

  async obter(id: string) {
    const execucao = await this.execucoes.buscarComNomes(id)
    if (!execucao) throw naoEncontrado('Execução')
    const [tentativas, transicoes] = await Promise.all([
      this.tentativas.listarDaExecucao(id),
      this.execucoes.listarTransicoes(id),
    ])
    return { ...execucao, tentativas, transicoes }
  }

  lerLogs(id: string, tentativaId: string, depoisDe: number, limite: number) {
    return this.logs.listar(id, tentativaId, depoisDe, limite)
  }

  /** O log inteiro como texto, em blocos: um log grande não precisa caber na memória. */
  async *exportarLogs(id: string, tentativaId: string) {
    let depoisDe = -1
    for (;;) {
      const linhas = await this.logs.listar(id, tentativaId, depoisDe, LINHAS_POR_LOTE)
      yield linhas.map((l) => `${l.em.toISOString()} [${l.nivel}] ${l.texto}\n`).join('')
      depoisDe = linhas.at(-1)?.sequencia ?? depoisDe
      if (linhas.length < LINHAS_POR_LOTE) return
    }
  }

  async cancelar(id: string, autor: string) {
    await this.banco.transacao(async () => this.ciclo.cancelar(await this.ciclo.travar(id), autor))
    // A vaga liberada pode servir para a próxima da fila
    void this.despacho.despachar()
  }

  /** Vale só para esta execução; para o dia inteiro existe o dia pulado do agendamento. */
  async pular(id: string, motivo: string, autor: string) {
    await this.banco.transacao(async () => this.ciclo.pular(await this.ciclo.travar(id), motivo, autor))
  }

  async desfazerPulo(id: string, autor: string) {
    await this.banco.transacao(async () => this.ciclo.desfazerPulo(await this.ciclo.travar(id), autor))
  }

  /** Cria outra execução com os mesmos parâmetros; a original não muda. */
  async reexecutar(id: string, autor: string) {
    const nova = await this.banco.transacao(async () => {
      const original = await this.ciclo.travar(id)
      if (original.origem === 'fila')
        throw new ErroApi(409, 'item_de_fila', 'Esta execução é de um item de fila. Reabra o item.')
      const agendamento = await this.execucoes.buscarAgendamento(original.agendamentoId)
      if (!agendamento) throw naoEncontrado('Agendamento')
      return this.ciclo.criar(agendamento, {
        origem: 'manual',
        previstoPara: new Date(),
        parametros: original.parametros,
        criadaPor: autor,
      })
    })
    void this.despacho.despachar()
    return { id: nova?.id }
  }
}
