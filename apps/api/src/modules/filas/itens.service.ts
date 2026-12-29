import { Inject, Injectable } from '@nestjs/common'
import type { EstadoItem } from '@repo/models'
import { ErroApi, naoEncontrado } from '@repo/servidor'
import { BancoService } from '../../db/banco.service'
import type { execucoes } from '../../db/schema'
import { AvisosService } from '../avisos/avisos.service'
import { EventosService } from '../eventos/eventos.service'
import { type AcaoNoItem, decidirDesfecho, FALHAS_PARA_PAUSAR, podeNoItem } from './itens.regras'
import { ItensRepository, type LinhaItem } from './itens.repository'

type LinhaExecucao = typeof execucoes.$inferSelect

const DIAS_DO_CONTEUDO = 30
const ENCERRADOS: EstadoItem[] = ['concluido', 'cancelado', 'falhou']

/**
 * Única porta de escrita do estado dos itens, depois do registro e da chegada pelo Kafka.
 *
 *   recebido ──> disponivel ──> em_andamento ──> concluido
 *                    ^               │ │ └─────> falhou ────┐
 *                    │               │ └───────> em_revisao ┤
 *                    │ (vai repetir) │                      │
 *                    └───────────────┴──── reabrir ─────────┘
 *
 * Quem muda um item em andamento é sempre a execução dele, na mesma transação (`receberDesfecho`). As travas
 * seguem uma ordem fixa, execução e depois item, para duas transações nunca esperarem uma pela outra.
 */
@Injectable()
export class ItensService {
  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(ItensRepository) private readonly repositorio: ItensRepository,
    @Inject(EventosService) private readonly eventos: EventosService,
    @Inject(AvisosService) private readonly avisos: AvisosService,
  ) {}

  /** A vaga foi reservada e a execução, criada. */
  entregar(item: LinhaItem, execucaoId: string) {
    return this.mudar(item, 'em_andamento', null, 'sistema', {
      execucaoId,
      tentativas: item.tentativas + 1,
    })
  }

  /** A VM não chegou a começar: o item volta para a fila como se nada tivesse acontecido. */
  async devolver(execucao: LinhaExecucao, motivo: string) {
    const item = await this.travarDaExecucao(execucao)
    if (item?.estado !== 'em_andamento') return
    await this.mudar(item, 'disponivel', motivo, 'sistema', {
      execucaoId: null,
      tentativas: item.tentativas - 1,
    })
  }

  /** A execução do item terminou: conclui, repete, falha ou manda para revisão. */
  async receberDesfecho(execucao: LinhaExecucao) {
    const item = await this.travarDaExecucao(execucao)
    if (item?.estado !== 'em_andamento') return
    const regras = await this.repositorio.buscarRegras(item.filaId, execucao.id)
    if (!regras) return

    const { para, falha } = decidirDesfecho(
      {
        estado: execucao.estado,
        comecou: execucao.tentativaAtual > 0,
        codigoSaida: regras.codigoSaida,
        tentativas: item.tentativas,
      },
      regras,
    )
    const disponivelEm =
      para === 'disponivel' ? new Date(Date.now() + regras.esperaRetentativaS * 1000) : item.disponivelEm
    await this.mudar(item, para, execucao.motivo, 'vm', { disponivelEm })
    if (para === 'concluido') await this.repositorio.zerarFalhas(item.filaId)
    if (falha) await this.contarFalha(item, regras.nome)
  }

  /**
   * O resultado chegou depois de o servidor desistir. Corrige o item se esta ainda for a última execução dele
   * e ninguém tiver decidido nada.
   */
  async receberResultadoTardio(execucao: LinhaExecucao, resultado: string) {
    const item = await this.travarDaExecucao(execucao)
    if (!item || (item.estado !== 'em_revisao' && item.estado !== 'disponivel')) return
    const motivo = 'A VM voltou e informou o resultado'
    if (resultado === 'concluida') await this.mudar(item, 'concluido', motivo, 'vm')
    else if (resultado === 'falhou' && item.estado === 'em_revisao')
      await this.mudar(item, 'falhou', motivo, 'vm')
  }

  /** Decisão de uma pessoa sobre um item que não está com uma VM. */
  decidir(item: LinhaItem, acao: AcaoNoItem, motivo: string, autor: string) {
    if (!podeNoItem(acao, item.estado))
      throw new ErroApi(409, 'estado_nao_permite', 'O item mudou e não aceita mais esta ação.')
    if (acao === 'concluir') return this.mudar(item, 'concluido', motivo || 'Concluído à mão', autor)
    if (acao === 'cancelar') return this.mudar(item, 'cancelado', motivo || 'Cancelado à mão', autor)
    if (!item.dadosCifrados)
      throw new ErroApi(409, 'conteudo_apagado', 'O conteúdo deste item já foi apagado. Registre outro.')
    return this.mudar(item, 'disponivel', motivo || 'Reaberto à mão', autor, {
      tentativas: 0,
      disponivelEm: new Date(),
    })
  }

  async travar(id: string) {
    const item = await this.repositorio.travar(id)
    if (!item) throw naoEncontrado('Item')
    return item
  }

  /** Verdadeiro no máximo uma vez por hora para cada fila, para um alerta não virar milhares. */
  podeAlertar(filaId: string) {
    return this.repositorio.reservarAlerta(filaId)
  }

  apagarConteudos() {
    return this.repositorio.apagarConteudos(DIAS_DO_CONTEUDO)
  }

  /** Só devolve o item se esta ainda for a execução atual dele. */
  private async travarDaExecucao(execucao: LinhaExecucao) {
    if (!execucao.itemId) return undefined
    const item = await this.repositorio.travar(execucao.itemId)
    return item?.execucaoId === execucao.id ? item : undefined
  }

  private mudar(
    item: LinhaItem,
    para: EstadoItem,
    motivo: string | null,
    autor: string,
    extras: Partial<LinhaItem> = {},
  ) {
    return this.banco.transacao(async () => {
      const encerradoEm = ENCERRADOS.includes(para) ? new Date() : null
      const execucaoId = extras.execucaoId === undefined ? item.execucaoId : extras.execucaoId
      await this.repositorio.atualizar(item.id, { estado: para, motivo, encerradoEm, ...extras })
      await this.repositorio.inserirHistorico([
        { itemId: item.id, de: item.estado, para, motivo, autor, execucaoId },
      ])
      if (para === 'falhou' || para === 'em_revisao')
        await this.repositorio.anunciar([
          {
            topico: 'dlq',
            chave: item.id,
            conteudo: { itemId: item.id, filaId: item.filaId, estado: para, motivo, execucaoId },
          },
        ])
      this.avisos.avisar({ recurso: 'filas' })
    })
  }

  private async contarFalha({ filaId }: LinhaItem, nome: string) {
    const fila = await this.repositorio.somarFalha(filaId)
    if (!fila || fila.pausada) return
    if (fila.falhasSeguidas >= FALHAS_PARA_PAUSAR) {
      const motivo = `${FALHAS_PARA_PAUSAR} itens seguidos terminaram com erro`
      await this.repositorio.pausar(filaId, motivo)
      await this.eventos.registrar('fila_pausada', `A fila de ${nome} foi pausada: ${motivo}`)
    } else if (await this.podeAlertar(filaId))
      await this.eventos.registrar('fila_com_erros', `A fila de ${nome} tem itens com erro para conferir`)
  }
}
