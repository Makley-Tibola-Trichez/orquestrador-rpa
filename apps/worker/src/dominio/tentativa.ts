import type { Encerramento, LinhaWorker, MensagemDoWorker } from '@repo/models'
import { interrompida } from './encerramento'

const SEM_PULSO_MS = 60_000

export interface Inicio {
  executorPid: number
  pid: number | null
  em: number
}

/** O que se sabe de uma tentativa olhando os arquivos que o executor grava. */
export interface Situacao {
  inicio?: Inicio
  fim?: Encerramento
  /** O processo do executor ainda existe. */
  executorAberto: boolean
  /** Última vez que o executor mostrou que está vivo. */
  ultimoPulsoEm?: number
}

/**
 * Uma execução em andamento nesta VM, do ponto de vista do envio ao servidor.
 *
 * Decide o que enviar e em que ordem: primeiro o início, depois os logs e só então o fim. Um lote por vez:
 * enquanto o servidor não confirma, nada novo é enviado, e por isso nada se perde numa queda.
 */
export class Tentativa {
  private inicioEnviado = false
  private aguardandoConfirmacao = false

  /**
   * @param ultimaConfirmada última linha de log que o servidor já gravou (-1 se nenhuma)
   * @param acompanhadaDesde quando este worker começou a olhar para ela
   */
  constructor(
    readonly id: string,
    private ultimaConfirmada = -1,
    private readonly acompanhadaDesde = Date.now(),
  ) {}

  get confirmadaAte() {
    return this.ultimaConfirmada
  }

  get podeEnviar() {
    return !this.aguardandoConfirmacao
  }

  confirmarLogs(ate: number) {
    this.ultimaConfirmada = Math.max(this.ultimaConfirmada, ate)
    this.aguardandoConfirmacao = false
  }

  /** Mensagens a enviar agora. `linhas` são as que o servidor ainda não confirmou. */
  proximasMensagens(
    inicio: Inicio | undefined,
    encerramento: Encerramento | undefined,
    linhas: LinhaWorker[],
  ) {
    const mensagens: MensagemDoWorker[] = []
    if (inicio && !this.inicioEnviado) {
      mensagens.push({ tipo: 'iniciada', tentativaId: this.id, pid: inicio.pid, em: inicio.em })
      this.inicioEnviado = true
    }
    if (linhas.length > 0) mensagens.push({ tipo: 'logs', tentativaId: this.id, linhas })
    else if (encerramento) mensagens.push({ tipo: 'encerrada', tentativaId: this.id, encerramento })
    else return mensagens
    this.aguardandoConfirmacao = true
    return mensagens
  }

  /** Como terminou, ou `undefined` se ainda está rodando. */
  encerramento({ inicio, fim, executorAberto, ultimoPulsoEm }: Situacao, agora = Date.now()) {
    if (fim) return fim
    // Dá tempo de o executor abrir, ou de voltar a pulsar depois de a VM acordar
    if (agora - this.acompanhadaDesde < SEM_PULSO_MS) return undefined
    const pulsando = ultimoPulsoEm !== undefined && agora - ultimoPulsoEm <= SEM_PULSO_MS
    // Conferir só o processo não basta: o Windows reaproveita números de processos
    if (inicio && executorAberto && pulsando) return undefined
    return interrompida('O processo terminou sem informar o resultado (VM reiniciada?)')
  }
}
