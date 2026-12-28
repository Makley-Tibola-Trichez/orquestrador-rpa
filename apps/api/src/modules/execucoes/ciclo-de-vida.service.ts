import { Inject, Injectable } from '@nestjs/common'
import { ehFinal, type Encerramento, type EstadoExecucao, type Parametros } from '@repo/models'
import { ErroApi, naoEncontrado } from '@repo/servidor'
import { BancoService } from '../../db/banco.service'
import type { Projecao } from '../../dominio/agenda'
import { paraLocal } from '../../dominio/tempo'
import { AvisosService } from '../avisos/avisos.service'
import { ConexoesService } from '../conexoes/conexoes.service'
import { EventosService } from '../eventos/eventos.service'
import type { LinhaItem } from '../filas/itens.repository'
import { ItensService } from '../filas/itens.service'
import { aindaNaoSaiu, ehFalha, motivoDaFalha, podeRepetir } from './execucoes.regras'
import { ExecucoesRepository, type LinhaAgendamento, type LinhaExecucao } from './execucoes.repository'
import { TentativasRepository } from './tentativas.repository'

interface NovaExecucao {
  origem: 'agendada' | 'manual'
  previstoPara: Date
  parametros?: Parametros
  criadaPor?: string
  /** Registra uma execução que não vai rodar (feriado, perdida, sobreposição). */
  ignorar?: string
}

/**
 * Única porta de escrita do estado das execuções.
 *
 *   agendada ─┐
 *   atrasada ─┼─> na_fila ──> pendente ──> em_execucao ──> concluida | falhou | tempo_esgotado
 *             │      ^         (oferta        │    │
 *             │      │        enviada à VM)   │    └─> cancelando ──> cancelada
 *             │      └── aguardando_retentativa <┘
 *             └─> ignorada (feriado, sobreposição ou espera longa demais)
 *
 * `agendada` é a execução registrada com antecedência (`agendar`). Na hora dela, `criar` a coloca na fila.
 * Uma pessoa pode pular antes disso (`pular`), e ela vira `ignorada`.
 *
 * A execução de um item de fila é a exceção: nasce `pendente`, já com a VM escolhida (`criarDoItem`), e nunca
 * repete. Quem repete é o item, com outra execução. O fim dela decide o destino do item na mesma transação.
 *
 * `interrompida` é quando não dá para saber como terminou (a VM caiu, por exemplo).
 *
 * Todo método que altera algo roda dentro de `banco.transacao()`: a mudança de estado, o histórico, os
 * totais e os avisos são gravados juntos ou não são gravados.
 */
@Injectable()
export class CicloDeVidaService {
  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(ExecucoesRepository) private readonly execucoes: ExecucoesRepository,
    @Inject(TentativasRepository) private readonly tentativas: TentativasRepository,
    @Inject(EventosService) private readonly eventos: EventosService,
    @Inject(AvisosService) private readonly avisos: AvisosService,
    @Inject(ConexoesService) private readonly conexoes: ConexoesService,
    @Inject(ItensService) private readonly itens: ItensService,
  ) {}

  async travar(id: string) {
    const execucao = await this.execucoes.travar(id)
    if (!execucao) throw naoEncontrado('Execução')
    return execucao
  }

  /** Muda o estado, guarda o histórico e, se for o fim, fecha as contas da execução. */
  mudarEstado(
    execucao: LinhaExecucao,
    para: EstadoExecucao,
    motivo: string | null,
    autor: string,
    extras: Partial<LinhaExecucao> = {},
  ) {
    return this.banco.transacao(async () => {
      if (ehFinal(execucao.estado)) throw new ErroApi(409, 'ja_encerrada', 'Esta execução já terminou.')
      const final = ehFinal(para)
      const nova = await this.execucoes.atualizar(execucao.id, {
        estado: para,
        motivo,
        ...(final ? { encerradaEm: new Date() } : {}),
        ...extras,
      })
      if (!nova) throw naoEncontrado('Execução')
      await this.execucoes.inserirTransicao({
        execucaoId: nova.id,
        de: execucao.estado,
        para,
        motivo,
        autor,
      })
      this.avisarMudanca(nova)
      if (final) {
        await this.fecharContas(nova)
        await this.itens.receberDesfecho(nova)
      }
      return nova
    })
  }

  /**
   * Coloca uma execução na fila, ou só a registra como ignorada. Se o horário já estava registrado com
   * antecedência, aproveita aquele registro. Devolve `undefined` se ele já foi pulado ou já rodou.
   */
  criar(agendamento: LinhaAgendamento, dados: NovaExecucao) {
    return this.banco.transacao(async () => {
      const registrada =
        dados.origem === 'agendada'
          ? await this.execucoes.travarPrevista(agendamento.id, dados.previstoPara)
          : undefined
      if (registrada && registrada.estado !== 'agendada') return undefined

      let { ignorar } = dados
      if (!ignorar && dados.origem === 'agendada') ignorar = await this.resolverSobreposicao(agendamento)
      const estado: EstadoExecucao = ignorar ? 'ignorada' : 'na_fila'
      const valores = {
        ...(await this.copiarCadastro(agendamento)),
        origem: dados.origem,
        estado,
        motivo: ignorar ?? null,
        previstoPara: dados.previstoPara,
        disponivelEm: dados.previstoPara,
        criadaEm: new Date(),
        encerradaEm: ignorar ? new Date() : null,
        parametros: dados.parametros ?? agendamento.parametros,
        criadaPor: dados.criadaPor ?? null,
      }
      const execucao = registrada
        ? await this.execucoes.atualizar(registrada.id, valores)
        : await this.execucoes.inserir(valores)
      if (!execucao) return undefined

      await this.execucoes.inserirTransicao({
        execucaoId: execucao.id,
        de: registrada?.estado,
        para: estado,
        motivo: ignorar ?? null,
        autor: dados.criadaPor ?? 'sistema',
      })
      this.avisos.avisar({ recurso: 'execucoes', id: execucao.id })
      if (ignorar)
        await this.eventos.registrar('execucao_ignorada', `${agendamento.nome}: ${ignorar}`, execucao.id)
      return execucao
    })
  }

  /** Execução de um item de fila, já com a vaga reservada na VM. */
  criarDoItem(agendamentoId: string, item: LinhaItem, workerId: string) {
    return this.banco.transacao(async () => {
      const agendamento = await this.execucoes.buscarAgendamento(agendamentoId)
      if (!agendamento) throw naoEncontrado('Agendamento')
      const execucao = await this.execucoes.inserir({
        ...(await this.copiarCadastro(agendamento)),
        origem: 'fila',
        estado: 'pendente',
        itemId: item.id,
        workerId,
        previstoPara: new Date(),
        disponivelEm: item.disponivelEm,
        parametros: agendamento.parametros,
        prioridade: item.prioridade,
        retentativas: 0,
        criadaPor: item.autor,
      })
      if (!execucao) throw new Error('A execução do item não foi gravada')
      await this.execucoes.inserirTransicao({ execucaoId: execucao.id, para: 'pendente', autor: 'sistema' })
      this.avisarMudanca(execucao)
      return execucao
    })
  }

  /** Registra execuções futuras, para aparecerem na tela antes da hora. */
  agendar(agendamento: LinhaAgendamento, projecoes: Projecao[]) {
    return this.banco.transacao(async () => {
      if (projecoes.length === 0) return
      const cadastro = await this.copiarCadastro(agendamento)
      const inseridas = await this.execucoes.inserirVarias(
        projecoes.map(({ previstoPara, adiadaDe }) => ({
          ...cadastro,
          origem: 'agendada' as const,
          estado: 'agendada' as const,
          previstoPara,
          adiadaDe,
          disponivelEm: previstoPara,
          parametros: agendamento.parametros,
        })),
      )
      if (inseridas > 0) this.avisos.avisar({ recurso: 'execucoes' })
    })
  }

  /** Uma pessoa decidiu que esta execução futura não vai rodar. Não gera alerta. */
  pular(execucao: LinhaExecucao, motivo: string, autor: string) {
    if (execucao.estado !== 'agendada')
      throw new ErroApi(409, 'nao_pode_pular', 'Só dá para pular uma execução que ainda não chegou à hora.')
    const texto = motivo ? `Pulada manualmente: ${motivo}` : 'Pulada manualmente'
    return this.trocarFutura(execucao, 'ignorada', texto, autor)
  }

  /** Desfaz `pular`, enquanto a hora não chega. */
  desfazerPulo(execucao: LinhaExecucao, autor: string) {
    if (execucao.estado !== 'ignorada' || execucao.previstoPara <= new Date())
      throw new ErroApi(409, 'nao_pode_desfazer', 'A hora desta execução já passou.')
    return this.trocarFutura(execucao, 'agendada', null, autor)
  }

  private trocarFutura(
    execucao: LinhaExecucao,
    para: 'agendada' | 'ignorada',
    motivo: string | null,
    autor: string,
  ) {
    return this.banco.transacao(async () => {
      const encerradaEm = para === 'ignorada' ? new Date() : null
      await this.execucoes.atualizar(execucao.id, { estado: para, motivo, encerradaEm })
      await this.execucoes.inserirTransicao({
        execucaoId: execucao.id,
        de: execucao.estado,
        para,
        motivo,
        autor,
      })
      this.avisos.avisar({ recurso: 'execucoes', id: execucao.id })
    })
  }

  /** Copiado para a execução: editar o cadastro depois não muda o histórico. */
  private async copiarCadastro(agendamento: LinhaAgendamento) {
    const base = await this.execucoes.buscarBaseDaAutomacao(agendamento.automacaoId)
    if (!base) throw naoEncontrado('Automação')
    return {
      ...base,
      automacaoId: agendamento.automacaoId,
      agendamentoId: agendamento.id,
      poolId: agendamento.poolId,
      prioridade: agendamento.prioridade,
    }
  }

  /** Quem ainda não chegou à VM é cancelado na hora; o resto espera a VM confirmar que encerrou. */
  cancelar(execucao: LinhaExecucao, autor: string, motivo = 'Cancelada pelo usuário') {
    return this.banco.transacao(async () => {
      if (execucao.estado === 'cancelando') return execucao
      if (aindaNaoSaiu(execucao.estado)) return this.mudarEstado(execucao, 'cancelada', motivo, autor)

      const tentativa = await this.tentativas.buscarAberta(execucao.id)
      if (!tentativa?.autorizadaEm) {
        if (tentativa) await this.tentativas.remover(tentativa.id)
        return this.mudarEstado(execucao, 'cancelada', motivo, autor)
      }
      this.banco.aoConfirmar(() =>
        this.conexoes.enviar(tentativa.workerId, { tipo: 'cancelar', tentativaId: tentativa.id }),
      )
      return this.mudarEstado(execucao, 'cancelando', motivo, autor)
    })
  }

  /** A VM não confirmou a oferta: nada começou, então pode voltar para a fila. */
  devolver(execucao: LinhaExecucao, tentativaId: string, motivo: string) {
    return this.banco.transacao(async () => {
      await this.tentativas.remover(tentativaId)
      if (execucao.estado === 'cancelando') return this.mudarEstado(execucao, 'cancelada', motivo, 'sistema')
      if (execucao.itemId) {
        // Quem espera na fila é o item; esta execução não chegou a existir para a VM
        await this.itens.devolver(execucao, motivo)
        await this.execucoes.remover(execucao.id)
        return execucao
      }
      return this.mudarEstado(execucao, 'na_fila', motivo, 'sistema', { workerId: null })
    })
  }

  /** A VM abriu o processo. */
  iniciarTentativa(tentativaId: string, execucaoId: string, pid: number | null, em: Date) {
    return this.banco.transacao(async () => {
      const execucao = await this.travar(execucaoId)
      await this.tentativas.marcarInicio(tentativaId, pid, em)
      if (execucao.estado !== 'pendente') return
      await this.mudarEstado(execucao, 'em_execucao', null, 'vm', { iniciadaEm: execucao.iniciadaEm ?? em })
    })
  }

  /** Recebe o resultado de uma tentativa e decide o destino da execução. */
  encerrarTentativa(tentativaId: string, fim: Encerramento) {
    return this.banco.transacao(async () => {
      const tentativa = await this.tentativas.buscar(tentativaId)
      if (!tentativa) return
      const execucao = await this.travar(tentativa.execucaoId)
      // Mensagem repetida depois de uma reconexão: já foi tratada
      if (tentativa.encerradaEm && tentativa.resultado !== 'interrompida') return
      await this.tentativas.atualizar(tentativaId, {
        encerradaEm: new Date(fim.em),
        codigoSaida: fim.codigoSaida,
        resultado: fim.resultado,
        erro: fim.erro?.slice(0, 2000) ?? null,
      })
      if (ehFinal(execucao.estado)) await this.anotarResultadoTardio(execucao, fim)
      else await this.aplicarResultado(execucao, fim)
    })
  }

  private async aplicarResultado(execucao: LinhaExecucao, fim: Encerramento) {
    if (fim.resultado === 'concluida') return this.mudarEstado(execucao, 'concluida', null, 'vm')
    if (execucao.estado === 'cancelando') {
      const estado = fim.resultado === 'interrompida' ? 'interrompida' : 'cancelada'
      return this.mudarEstado(execucao, estado, execucao.motivo, 'vm')
    }
    const motivo = motivoDaFalha(fim)
    const codigosSemRetentativa = await this.execucoes.buscarCodigosSemRetentativa(execucao.automacaoId)
    if (podeRepetir(fim, { ...execucao, codigosSemRetentativa })) {
      const disponivelEm = new Date(Date.now() + execucao.esperaRetentativaS * 1000)
      return this.mudarEstado(execucao, 'aguardando_retentativa', motivo, 'vm', { disponivelEm, fase: null })
    }
    return this.mudarEstado(execucao, fim.resultado, motivo, 'vm')
  }

  /** O servidor já tinha desistido desta execução: o estado não muda, mas o histórico conta a verdade. */
  private async anotarResultadoTardio(execucao: LinhaExecucao, fim: Encerramento) {
    await this.execucoes.inserirTransicao({
      execucaoId: execucao.id,
      de: execucao.estado,
      para: execucao.estado,
      motivo: `Resultado recebido depois do encerramento: ${fim.resultado}`,
      autor: 'vm',
    })
    this.avisarMudanca(execucao)
    await this.itens.receberResultadoTardio(execucao, fim.resultado)
  }

  /** As filas avisam à parte: com muitos itens, cada aviso comum faria todas as telas recarregarem. */
  private avisarMudanca({ id, origem }: LinhaExecucao) {
    this.avisos.avisar({ recurso: origem === 'fila' ? 'filas' : 'execucoes', id })
  }

  /** Aplica a regra do agendamento quando a execução anterior ainda está aberta. */
  private async resolverSobreposicao(agendamento: LinhaAgendamento) {
    // Nestas duas a execução entra na fila; o despacho decide se espera a anterior ou roda junto
    if (agendamento.sobreposicao === 'enfileirar' || agendamento.sobreposicao === 'simultanea')
      return undefined
    const abertas = await this.execucoes.travarAbertasDoAgendamento(agendamento.id)
    if (abertas.length === 0) return undefined
    if (agendamento.sobreposicao === 'ignorar_nova') return 'A execução anterior ainda não terminou'
    for (const aberta of abertas) await this.cancelar(aberta, 'sistema', 'Substituída por uma nova execução')
    return undefined
  }

  /** Fim da execução: soma nos totais do dia e registra o evento que pode virar alerta. */
  private async fecharContas(execucao: LinhaExecucao) {
    const agendamento = await this.execucoes.buscarAgendamento(execucao.agendamentoId)
    const nome = agendamento?.nome ?? 'Execução'
    const ok = execucao.estado === 'concluida'
    const falhou = ehFalha(execucao.estado)
    if (ok || falhou)
      await this.execucoes.somarResumo({
        agendamentoId: execucao.agendamentoId,
        dia: paraLocal(new Date(), agendamento?.fuso ?? 'UTC').dia,
        concluidas: ok ? 1 : 0,
        falhas: ok ? 0 : 1,
        duracaoS: ok ? await this.tentativas.duracaoDaUltima(execucao.id) : 0,
        // Sem itens tratados não houve trabalho poupado
        economiaS: ok && execucao.itens !== 0 ? execucao.tempoManualMin * 60 : 0,
      })

    // Nas filas o alerta é por fila, e não por item (`ItensService`)
    if (execucao.origem === 'fila') return
    const motivo = execucao.motivo ? `: ${execucao.motivo}` : ''
    if (execucao.estado === 'interrompida')
      await this.eventos.registrar('execucao_interrompida', `${nome} foi interrompida${motivo}`, execucao.id)
    else if (falhou) await this.eventos.registrar('execucao_falhou', `${nome} falhou${motivo}`, execucao.id)
    else if (execucao.estado === 'ignorada')
      await this.eventos.registrar('execucao_ignorada', `${nome} não rodou${motivo}`, execucao.id)
  }
}
