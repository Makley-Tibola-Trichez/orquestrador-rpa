import { CODIGO_AMBIENTE, type Encerramento, type LinhaWorker, PREFIXO_SINAL } from '@repo/models'
import type { DiarioDeLog } from '../dominio/diario-de-log'
import { interrompida } from '../dominio/encerramento'
import { montarRoteiro } from '../dominio/roteiro'
import type { Tarefa } from '../dominio/tarefa'
import type {
  AcompanhamentoDeProcesso,
  CodigoPronto,
  ExecutorDeProgramas,
  FonteDeCodigo,
  PastaDaExecucao,
  ProcessoAberto,
} from './portas'

const PULSO_MS = 5000
const CONFERIR_CANCELAMENTO_MS = 500
const ESPERA_COOPERATIVA_MS = 30_000
const ESPERA_MORTE_MS = 15_000

type Parada = 'cancelada' | 'tempo_esgotado'

/**
 * Caso de uso do executor: do código baixado ao resultado gravado.
 *
 *   1. grava o início e começa a pulsar (`executar`);
 *   2. baixa o código (`obterCodigo`);
 *   3. roda a preparação e o comando da tela (`rodarRoteiro`);
 *   4. grava o fim e sai (`encerrar`).
 *
 * Em paralelo, dois vigias podem parar tudo: o tempo limite e o pedido de cancelamento.
 */
export class ExecutarTarefa {
  /** Programa aberto no momento: o git ou o da automação. */
  private processo?: ProcessoAberto
  private parada?: Parada
  private automacaoIniciada = false

  constructor(
    private readonly tarefa: Tarefa,
    private readonly pasta: PastaDaExecucao,
    private readonly diario: DiarioDeLog,
    private readonly codigo: FonteDeCodigo,
    private readonly programas: ExecutorDeProgramas,
    /** Encerra este processo. O Windows fecha junto tudo o que a automação deixou aberto. */
    private readonly sair: () => never,
  ) {}

  async executar() {
    this.pasta.pulsar()
    setInterval(() => this.pasta.pulsar(), PULSO_MS).unref()
    this.pasta.gravarInicio({ executorPid: process.pid, pid: process.pid, em: Date.now() })
    this.vigiarTempo()
    this.vigiarCancelamento()

    const pronto = await this.obterCodigo()
    const codigoSaida = await this.rodarRoteiro(pronto)
    this.encerrar({ resultado: codigoSaida === 0 ? 'concluida' : 'falhou', codigoSaida, erro: null })
  }

  /** Erro que não veio da automação, como disco cheio. Não dá para saber até onde ela foi. */
  falharInesperadamente(erro: Error) {
    this.pasta.gravarFim(interrompida(`Falha no executor: ${erro.message}`))
    this.sair()
  }

  anotar(nivel: LinhaWorker['n'], texto: string) {
    this.pasta.anexarLinhas(this.diario.anotar(nivel, texto))
  }

  private async obterCodigo() {
    this.anotar('sistema', 'Obtendo o código da automação')
    try {
      const pronto = await this.codigo.obter(this.tarefa, this.acompanhamento())
      if (pronto.commit) {
        this.anotar('sistema', `Código na versão ${pronto.commit.slice(0, 8)}`)
        this.anotar('sistema', `${PREFIXO_SINAL}${JSON.stringify({ tipo: 'versao', commit: pronto.commit })}`)
      }
      return pronto
    } catch (erro) {
      // Nada da automação rodou ainda, então é uma falha comum, que pode ser repetida
      return this.encerrar({
        resultado: 'falhou',
        codigoSaida: CODIGO_AMBIENTE,
        erro: `Não foi possível obter o código: ${erro instanceof Error ? erro.message : String(erro)}`,
      })
    }
  }

  private async rodarRoteiro({ pasta }: CodigoPronto) {
    // Cancelada enquanto o código era baixado: a automação nem chega a começar
    if (this.parada) return null
    this.automacaoIniciada = true
    const arquivo = this.pasta.gravarRoteiro(montarRoteiro({ ...this.tarefa.comando, pasta }))
    try {
      return await this.programas.executarRoteiro(
        { arquivo, pasta, tarefa: this.tarefa },
        this.acompanhamento(),
      )
    } catch (erro) {
      return this.encerrar({
        resultado: 'falhou',
        codigoSaida: null,
        erro: `Não foi possível iniciar: ${erro instanceof Error ? erro.message : String(erro)}`,
      })
    }
  }

  private acompanhamento(): AcompanhamentoDeProcesso {
    return {
      aoEscrever: (nivel, linha) => this.anotar(nivel, linha),
      aoAbrir: (processo) => {
        this.processo = processo
        // A parada pode ter chegado entre dois programas
        if (this.parada) processo.matar()
      },
    }
  }

  private vigiarTempo() {
    const minutos = this.tarefa.tempoLimiteS / 60
    setTimeout(
      () => this.parar('tempo_esgotado', `Tempo limite de ${minutos} min atingido`),
      this.tarefa.tempoLimiteS * 1000,
    )
  }

  /** O worker avisa criando um arquivo, que a própria automação também pode observar. */
  private vigiarCancelamento() {
    const vigia = setInterval(() => {
      if (!this.pasta.cancelamentoPedido()) return
      clearInterval(vigia)
      // Só dá para esperar a automação encerrar com cuidado se ela já começou
      if (!this.tarefa.comando.cooperativo || !this.automacaoIniciada)
        return this.parar('cancelada', 'Cancelamento pedido')
      this.anotar('sistema', 'Cancelamento pedido; aguardando a automação encerrar')
      setTimeout(() => this.parar('cancelada', 'A automação não encerrou em 30 s'), ESPERA_COOPERATIVA_MS)
    }, CONFERIR_CANCELAMENTO_MS)
  }

  /** Mata o programa. Quem grava o fim é o fluxo normal, quando o programa realmente terminar. */
  private parar(motivo: Parada, mensagem: string) {
    if (this.parada) return
    this.parada = motivo
    this.anotar('sistema', mensagem)
    this.processo?.matar()
    setTimeout(() => {
      this.pasta.gravarFim(interrompida('O Windows não confirmou o encerramento'))
      this.sair()
    }, ESPERA_MORTE_MS)
  }

  private encerrar(fim: Omit<Encerramento, 'em'>): never {
    // Se foi parada de propósito, vale o motivo da parada, e não o erro que ela provocou
    const resultado = this.parada ? { ...fim, resultado: this.parada, erro: null } : fim
    this.pasta.gravarFim({ ...resultado, em: Date.now() })
    return this.sair()
  }
}
