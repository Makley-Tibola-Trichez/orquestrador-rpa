import { Inject, Injectable } from '@nestjs/common'
import {
  type Fila,
  type FiltroItens,
  type ItemDetalhe,
  type ItemEntrada,
  type ItemRegistrado,
  MAX_BYTES_ITEM,
} from '@repo/models'
import { cifrar, decifrar, ErroApi, naoEncontrado } from '@repo/servidor'
import { BancoService } from '../../db/banco.service'
import { MAX_ARGUMENTO, montarArgumento, usaItemJson } from '../../dominio/item-json'
import { env } from '../../env'
import { AuditoriaService } from '../auditoria/auditoria.service'
import { AvisosService } from '../avisos/avisos.service'
import { CicloDeVidaService } from '../execucoes/ciclo-de-vida.service'
import { DespachoFilaService } from '../execucoes/despacho-fila.service'
import { FilasRepository } from './filas.repository'
import type { AcaoNoItem } from './itens.regras'
import { ItensRepository, type LinhaItem } from './itens.repository'
import { ItensService } from './itens.service'

/** Registros gravados ao mesmo tempo. O resto espera, para um pico não tomar todas as conexões do banco. */
const MAX_GRAVACOES = 4

type LinhaFila = NonNullable<Awaited<ReturnType<FilasRepository['buscar']>>>

/** O que as pessoas e os outros sistemas fazem com as filas. A entrega às VMs é do `DespachoFilaService`. */
@Injectable()
export class FilasService {
  private gravando = 0
  private readonly esperando: Array<() => void> = []

  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(FilasRepository) private readonly repositorio: FilasRepository,
    @Inject(ItensRepository) private readonly itens: ItensRepository,
    @Inject(ItensService) private readonly cicloDosItens: ItensService,
    @Inject(CicloDeVidaService) private readonly ciclo: CicloDeVidaService,
    @Inject(DespachoFilaService) private readonly despacho: DespachoFilaService,
    @Inject(AuditoriaService) private readonly auditoria: AuditoriaService,
    @Inject(AvisosService) private readonly avisos: AvisosService,
  ) {}

  async listar() {
    return (await this.repositorio.listar()).map((linha) => this.apresentar(linha))
  }

  async obter(id: string) {
    const fila = await this.repositorio.buscar(id)
    if (!fila) throw naoEncontrado('Fila')
    return this.apresentar(fila)
  }

  // ---- Registro

  /**
   * Grava os itens e as mensagens que os anunciam. A resposta sai na ordem do pedido, e uma referência que já
   * existia volta como `repetido`: quem envia pode tentar de novo sem medo.
   */
  async registrar(filaId: string, entrada: ItemEntrada[], autor: string): Promise<ItemRegistrado[]> {
    if (!env.KAFKA_BROKERS)
      throw new ErroApi(503, 'fila_desligada', 'As filas não estão ligadas neste servidor (KAFKA_BROKERS).')
    const fila = await this.repositorio.buscarParaRegistro(filaId)
    if (!fila) throw naoEncontrado('Fila')
    const comArgumento = usaItemJson(fila.comando)
    for (const [i, item] of entrada.entries()) this.conferirTamanho(item, comArgumento, i)

    const unicos = [
      ...new Map(entrada.toReversed().map((item) => [item.referencia, item])).values(),
    ].toReversed()
    // Um milissegundo de distância entre eles guarda a ordem em que vieram
    const inicio = Date.now() - unicos.length
    const novos = unicos.map((item, i) => ({
      referencia: item.referencia,
      dadosCifrados: cifrar(JSON.stringify(item.dados), env.CHAVE_CIFRA),
      prioridade: item.prioridade ?? fila.prioridade,
      criadoEm: new Date(inicio + i),
      disponivelEm: new Date(inicio + i),
    }))
    return this.comVezDeGravar(() => this.gravar(filaId, novos, entrada, autor))
  }

  // ---- Consulta e ações da tela

  async listarItens(filaId: string, filtro: FiltroItens) {
    return this.itens.listar(filaId, filtro)
  }

  async obterItem(filaId: string, id: string): Promise<ItemDetalhe> {
    const { dadosCifrados, ...item } = await this.buscarItem(filaId, id)
    const historico = await this.itens.listarHistorico(id)
    return {
      ...item,
      criadoEm: item.criadoEm.toISOString(),
      disponivelEm: item.disponivelEm.toISOString(),
      encerradoEm: item.encerradoEm?.toISOString() ?? null,
      dados: dadosCifrados ? JSON.parse(decifrar(dadosCifrados, env.CHAVE_CIFRA)) : null,
      historico: historico.map((passo) => ({ ...passo, em: passo.em.toISOString() })),
    }
  }

  async decidirItem(filaId: string, id: string, acao: AcaoNoItem, motivo: string, autor: string) {
    const item = await this.buscarItem(filaId, id)
    await this.banco.transacao(async () => {
      if (acao === 'cancelar' && item.estado === 'em_andamento')
        await this.cancelarExecucao(item, motivo, autor)
      else await this.cicloDosItens.decidir(await this.cicloDosItens.travar(id), acao, motivo, autor)
      await this.auditoria.registrar(autor, `item.${acao}`, `${item.referencia} (${id})`)
    })
    void this.despacho.despachar()
  }

  async definirPausa(id: string, pausada: boolean, autor: string) {
    await this.banco.transacao(async () => {
      const motivo = pausada ? `Pausada por ${autor}` : null
      if (!(await this.repositorio.definirPausa(id, pausada, motivo))) throw naoEncontrado('Fila')
      await this.auditoria.registrar(autor, pausada ? 'fila.pausar' : 'fila.retomar', id)
      this.avisos.avisar({ recurso: 'filas' })
    })
    void this.despacho.despachar()
  }

  // ---- Apoio

  private gravar(
    filaId: string,
    novos: Parameters<ItensRepository['inserirNovos']>[2],
    entrada: ItemEntrada[],
    autor: string,
  ) {
    return this.banco.transacao(async () => {
      const criados = await this.itens.inserirNovos(filaId, autor, novos)
      await this.itens.inserirHistorico(criados.map(({ id }) => ({ itemId: id, para: 'recebido', autor })))
      await this.itens.anunciar(
        criados.map(({ id }) => ({ topico: 'itens', chave: id, conteudo: { itemId: id, filaId } })),
      )
      const porReferencia = new Map(criados.map((item) => [item.referencia, { ...item, repetido: false }]))
      const faltam = novos.map((item) => item.referencia).filter((r) => !porReferencia.has(r))
      if (faltam.length > 0)
        for (const item of await this.itens.buscarPorReferencias(filaId, faltam))
          porReferencia.set(item.referencia, { ...item, repetido: true })
      if (criados.length > 0) this.avisos.avisar({ recurso: 'filas' })

      const vistos = new Set<string>()
      return entrada.map(({ referencia }): ItemRegistrado => {
        const item = porReferencia.get(referencia)
        if (!item) throw new Error('O item registrado não foi encontrado')
        const repetido = item.repetido || vistos.has(referencia)
        vistos.add(referencia)
        return { ...item, repetido }
      })
    })
  }

  private conferirTamanho({ referencia, dados }: ItemEntrada, comArgumento: boolean, posicao: number) {
    const recusar = (motivo: string) =>
      new ErroApi(400, 'item_grande', `Item ${referencia}: ${motivo}`, { [`itens.${posicao}.dados`]: motivo })
    if (Buffer.byteLength(JSON.stringify(dados)) > MAX_BYTES_ITEM) throw recusar('Os dados passam de 64 KB.')
    if (comArgumento && montarArgumento(dados).length > MAX_ARGUMENTO)
      throw recusar(
        'Os dados não cabem em $ItemJson. Diminua ou leia do arquivo indicado em RPA_PARAMETROS_ARQUIVO.',
      )
  }

  private async comVezDeGravar<T>(operacao: () => Promise<T>) {
    if (this.gravando >= MAX_GRAVACOES) await new Promise<void>((ok) => this.esperando.push(ok))
    else this.gravando += 1
    try {
      return await operacao()
    } finally {
      // Passa a vez adiante; só devolve a vaga se ninguém espera
      const proximo = this.esperando.shift()
      if (proximo) proximo()
      else this.gravando -= 1
    }
  }

  /** O item muda quando a execução terminar: a VM ainda precisa confirmar que encerrou o programa. */
  private async cancelarExecucao(item: LinhaItem, motivo: string, autor: string) {
    if (!item.execucaoId) return
    const execucao = await this.ciclo.travar(item.execucaoId)
    if (execucao.encerradaEm)
      throw new ErroApi(409, 'estado_nao_permite', 'O item mudou e não aceita mais esta ação.')
    await this.ciclo.cancelar(execucao, autor, motivo || undefined)
  }

  private async buscarItem(filaId: string, id: string) {
    const item = await this.itens.buscar(id, filaId)
    if (!item) throw naoEncontrado('Item')
    return item
  }

  private apresentar(linha: LinhaFila): Fila {
    const { configurada, poolPausado, semKafka, vagasPorVm, vms, vmsOnline, ...fila } = linha
    const motivos: Array<[boolean, string]> = [
      [!linha.ativo, 'A automação está desativada'],
      [!configurada, 'Configure o comando da automação'],
      [linha.pausada, linha.motivoPausa ?? 'A fila está pausada'],
      [poolPausado, 'O pool está pausado'],
      [vagasPorVm === 0, 'O pool não tem vagas para filas'],
      [vms === 0, 'Nenhuma VM do pool pode receber itens desta fila'],
      [vmsOnline === 0, 'Nenhuma VM desta fila está online'],
      [
        semKafka,
        'Há itens que não passaram pelo Kafka. Confira se o processo da fila está ligado e o log dele',
      ],
    ]
    return { ...fila, impedimento: motivos.find(([impede]) => impede)?.[1] ?? null }
  }
}
