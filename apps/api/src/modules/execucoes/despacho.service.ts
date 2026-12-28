import { Inject, Injectable, Logger } from '@nestjs/common'
import type { Codigo, Ordem } from '@repo/models'
import { decifrar } from '@repo/servidor'
import { BancoService } from '../../db/banco.service'
import type { automacoes, workers } from '../../db/schema'
import { env } from '../../env'
import { AvisosService } from '../avisos/avisos.service'
import { ConexoesService } from '../conexoes/conexoes.service'
import { CicloDeVidaService } from './ciclo-de-vida.service'
import { DespachoRepository } from './despacho.repository'
import { estaAguardando } from './execucoes.regras'
import { ExecucoesRepository, type LinhaExecucao } from './execucoes.repository'
import { TentativasRepository } from './tentativas.repository'

const LOTE = 500
const PRAZO_OFERTA_S = 30

type LinhaVm = typeof workers.$inferSelect
type ItemDaFila = Awaited<ReturnType<DespachoRepository['listarFila']>>[number]

/** Quantas vagas estão tomadas por VM, por automação e por agendamento. */
class Ocupacao {
  private readonly contagem = new Map<string, number>()

  ocupar(...ids: string[]) {
    for (const id of ids) this.contagem.set(id, this.de(id) + 1)
  }

  de(id: string) {
    return this.contagem.get(id) ?? 0
  }
}

const atrasada = (motivo: string) => ({ estado: 'atrasada' as const, motivo })
const naFila = (motivo: string) => ({ estado: 'na_fila' as const, motivo })
const abrir = (cifrado: string) => decifrar(cifrado, env.CHAVE_CIFRA)

/**
 * Entrega as execuções da fila às VMs, respeitando os limites.
 *
 * A entrega tem dois passos, para uma execução nunca rodar em duas VMs:
 *   1. oferta: a tentativa é gravada e a VM recebe só o ID (`ofertar`);
 *   2. a VM aceita, e só então recebe o comando, os parâmetros e os segredos (`autorizar`).
 * Sem resposta em 30 s, a oferta vence e a execução volta para a fila (`vencerOfertas`).
 */
@Injectable()
export class DespachoService {
  private readonly log = new Logger('Despacho')
  private rodando = false
  private pedido = false

  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(DespachoRepository) private readonly repositorio: DespachoRepository,
    @Inject(ExecucoesRepository) private readonly execucoes: ExecucoesRepository,
    @Inject(TentativasRepository) private readonly tentativas: TentativasRepository,
    @Inject(CicloDeVidaService) private readonly ciclo: CicloDeVidaService,
    @Inject(ConexoesService) private readonly conexoes: ConexoesService,
    @Inject(AvisosService) private readonly avisos: AvisosService,
  ) {}

  /**
   * Pode ser chamado a qualquer momento por quem mudou algo (vaga livre, VM nova, execução criada).
   * Uma rodada por vez: pedidos feitos durante a rodada viram uma única repetição.
   */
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
    const fila = await this.repositorio.listarFila(LOTE)
    if (fila.length === 0) return
    const conectadas = new Set(this.conexoes.prontas().map(([id]) => id))
    const vms = (await this.repositorio.listarVmsAtivas()).filter((vm) => conectadas.has(vm.id))
    const ocupacao = await this.medirOcupacao()

    for (const item of fila) {
      const destino = this.escolherDestino(item, vms, ocupacao)
      if ('motivo' in destino) {
        await this.esperar(item.execucao.id, destino.estado, destino.motivo)
        continue
      }
      if (await this.ofertar(item.execucao.id, destino.vm.id))
        ocupacao.ocupar(destino.vm.id, item.automacao.id, item.execucao.agendamentoId)
    }
  }

  private async medirOcupacao() {
    const ocupacao = new Ocupacao()
    const abertas = await this.repositorio.listarTentativasAbertas()
    for (const t of abertas) ocupacao.ocupar(t.workerId, t.automacaoId, t.agendamentoId)
    // Processo que continua vivo numa execução já dada como interrompida também ocupa a vaga
    const conhecidas = new Set(abertas.map((t) => t.id))
    for (const [vmId, conexao] of this.conexoes.prontas())
      for (const id of conexao.vivas) if (!conhecidas.has(id)) ocupacao.ocupar(vmId)
    return ocupacao
  }

  /** A VM menos ocupada do pool, ou o motivo de ter que esperar. */
  private escolherDestino(
    { execucao, agendamento, automacao, pool }: ItemDaFila,
    vms: LinhaVm[],
    ocupacao: Ocupacao,
  ) {
    if (!automacao.comando) return atrasada('Configure o comando desta automação no cadastro')
    if (pool.pausado) return atrasada('O pool está pausado')
    const online = vms.filter((vm) => vm.poolId === pool.id && !vm.pausado)
    if (online.length === 0) return atrasada('Nenhuma VM do pool está online')

    // O horário espera o anterior, a não ser que o agendamento permita rodar junto. A execução manual foi
    // pedida por uma pessoa, então só respeita o limite da automação
    const esperaAnterior = execucao.origem === 'agendada' && agendamento.sobreposicao !== 'simultanea'
    if (esperaAnterior && ocupacao.de(execucao.agendamentoId) > 0)
      return naFila('Aguardando a execução anterior deste agendamento')
    if (ocupacao.de(automacao.id) >= automacao.limite)
      return naFila('Limite de execuções simultâneas da automação')
    const [vm] = online
      .filter((candidata) => ocupacao.de(candidata.id) < pool.limitePorVm)
      .toSorted((a, b) => ocupacao.de(a.id) - ocupacao.de(b.id))
    return vm ? { vm } : naFila('Aguardando vaga no pool')
  }

  /** Mantém a execução na fila e mostra na tela por que ela ainda não rodou. */
  private esperar(id: string, estado: 'na_fila' | 'atrasada', motivo: string) {
    return this.banco.transacao(async () => {
      const execucao = await this.ciclo.travar(id)
      // Foi cancelada entre a leitura da fila e agora
      if (!estaAguardando(execucao.estado)) return
      if (execucao.estado !== estado) await this.ciclo.mudarEstado(execucao, estado, motivo, 'sistema')
      else if (execucao.motivo !== motivo) {
        await this.execucoes.atualizar(id, { motivo })
        this.avisos.avisar({ recurso: 'execucoes', id })
      }
    })
  }

  /** Passo 1: reserva a vaga e avisa a VM. */
  private ofertar(id: string, workerId: string) {
    return this.banco.transacao(async () => {
      const execucao = await this.ciclo.travar(id)
      if (!estaAguardando(execucao.estado)) return false
      const numero = execucao.tentativaAtual + 1
      const tentativa = await this.tentativas.inserir({ execucaoId: id, workerId, numero })
      if (!tentativa) return false
      await this.ciclo.mudarEstado(execucao, 'pendente', null, 'sistema', { workerId })
      this.banco.aoConfirmar(() =>
        this.conexoes.enviar(workerId, { tipo: 'oferta', tentativaId: tentativa.id }),
      )
      return true
    })
  }

  /** Passo 2: a VM aceitou. Marca como autorizada e só então envia o comando e os segredos. */
  autorizar(workerId: string, tentativaId: string) {
    return this.banco.transacao(async () => {
      const tentativa = await this.tentativas.autorizar(tentativaId, workerId)
      if (!tentativa) return
      const execucao = await this.ciclo.travar(tentativa.execucaoId)
      if (execucao.estado !== 'pendente') return
      await this.execucoes.atualizar(execucao.id, {
        tentativaAtual: tentativa.numero,
        progresso: null,
        fase: null,
        itens: null,
      })
      const ordem = await this.montarOrdem(execucao, tentativaId, tentativa.numero)
      if (!ordem) return
      this.banco.aoConfirmar(() => {
        this.conexoes.obter(workerId)?.vivas.add(tentativaId)
        this.conexoes.enviar(workerId, { tipo: 'iniciar', ordem })
      })
    })
  }

  /** Junta tudo o que a VM precisa. É por isso que nada precisa ser configurado nela. */
  private async montarOrdem(
    execucao: LinhaExecucao,
    tentativaId: string,
    numero: number,
  ): Promise<Ordem | undefined> {
    const linha = await this.repositorio.buscarAutomacao(execucao.automacaoId)
    if (!linha) return undefined
    const { automacao } = linha
    const variaveis = await this.repositorio.listarVariaveis()
    const segredos = await this.repositorio.listarSegredosCifrados(automacao.id)
    return {
      tentativaId,
      execucaoId: execucao.id,
      automacaoId: automacao.id,
      automacao: automacao.nome,
      numero,
      comando: {
        codigo: this.origemDoCodigo(automacao, linha.tokenCifrado ? abrir(linha.tokenCifrado) : null),
        diretorio: automacao.diretorio,
        preparacao: automacao.preparacao,
        comando: automacao.comando,
        cooperativo: automacao.cancelamentoCooperativo,
        mostrarJanela: automacao.mostrarJanela,
      },
      tempoLimiteS: execucao.tempoLimiteMin * 60,
      parametros: execucao.parametros,
      variaveis: Object.fromEntries(variaveis.map((v) => [v.nome, v.valor])),
      segredos: Object.fromEntries(segredos.map((s) => [s.nome, abrir(s.cifrado)])),
    }
  }

  private origemDoCodigo(automacao: typeof automacoes.$inferSelect, token: string | null): Codigo {
    if (automacao.origemCodigo === 'pasta') return { tipo: 'pasta', caminho: automacao.pastaLocal }
    return { tipo: 'git', url: automacao.gitlabUrl, referencia: automacao.gitReferencia, token }
  }

  /** Ofertas sem resposta voltam para a fila. */
  async vencerOfertas() {
    for (const oferta of await this.tentativas.listarOfertasVencidas(PRAZO_OFERTA_S))
      await this.banco.transacao(async () => {
        const execucao = await this.ciclo.travar(oferta.execucaoId)
        const atual = await this.tentativas.buscarAberta(oferta.execucaoId)
        // A VM pode ter aceitado entre a consulta e a trava
        if (atual?.id !== oferta.id || atual.autorizadaEm) return
        await this.ciclo.devolver(execucao, oferta.id, 'A VM não respondeu à oferta')
      })
  }
}
