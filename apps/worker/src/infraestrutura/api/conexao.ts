import { type MensagemDaApi, mensagemDaApiSchema, type MensagemDoWorker, SINAL_MS } from '@repo/models'
import { WebSocket } from 'ws'
import type { CanalComServidor, Registrador } from '../../aplicacao/portas'
import type { Configuracao } from '../configuracao'
import { obterToken } from './credencial'

const SEM_PING_MS = 75_000
const CONFERIR_PING_MS = 10_000
const ESPERA_MAXIMA_MS = 30_000

interface Eventos {
  /** Primeira mensagem de cada conexão: quem é esta VM e o que ela tem em andamento. */
  apresentar: () => MensagemDoWorker
  receber: (mensagem: MensagemDaApi) => void
}

/**
 * WebSocket com o servidor. É sempre a VM que conecta, então não é preciso abrir nenhuma porta nela.
 * Se cair, reconecta sozinha, esperando cada vez mais entre as tentativas (até 30 s).
 */
export class ConexaoComServidor implements CanalComServidor {
  private socket?: WebSocket
  private falhas = 0
  /** Só vira `true` quando o servidor responde à apresentação. */
  pronto = false

  constructor(
    private readonly configuracao: Configuracao,
    private readonly registrar: Registrador,
  ) {}

  iniciar(eventos: Eventos) {
    setInterval(() => this.pronto && this.enviar({ tipo: 'sinal' }), SINAL_MS)
    void this.conectar(eventos)
  }

  enviar(mensagem: MensagemDoWorker) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(mensagem))
  }

  private async conectar(eventos: Eventos) {
    try {
      const socket = new WebSocket(this.endereco(), {
        headers: { authorization: `Bearer ${await obterToken(this.configuracao)}` },
        handshakeTimeout: 10_000,
        maxPayload: 32 * 1024 * 1024,
      })
      this.socket = socket
      const vigia = this.vigiarPing(socket)
      socket.on('open', () => this.enviar(eventos.apresentar()))
      socket.on('message', (dados) => this.receber(String(dados), eventos))
      socket.on('error', (erro) => this.registrar(`Conexão: ${erro.message}`))
      socket.on('close', (codigo) => {
        clearInterval(vigia)
        this.pronto = false
        this.reconectar(`desconectado (${codigo})`, eventos)
      })
    } catch (erro) {
      this.reconectar(erro instanceof Error ? erro.message : String(erro), eventos)
    }
  }

  private receber(texto: string, eventos: Eventos) {
    try {
      const mensagem = mensagemDaApiSchema.parse(JSON.parse(texto))
      eventos.receber(mensagem)
      if (mensagem.tipo !== 'ola_ok') return
      this.pronto = true
      this.falhas = 0
    } catch (erro) {
      this.registrar(`Mensagem não tratada: ${erro instanceof Error ? erro.message : String(erro)}`)
    }
  }

  private reconectar(motivo: string, eventos: Eventos) {
    // A variação aleatória evita que todas as VMs voltem no mesmo instante
    const espera = Math.min(ESPERA_MAXIMA_MS, 1000 * 2 ** this.falhas) * (0.8 + Math.random() * 0.4)
    this.falhas = Math.min(this.falhas + 1, 5)
    this.registrar(`${motivo}. Nova tentativa em ${Math.round(espera / 1000)} s`)
    setTimeout(() => void this.conectar(eventos), espera)
  }

  /** Sem o ping do servidor por muito tempo, a conexão morreu sem avisar. */
  private vigiarPing(socket: WebSocket) {
    let ultimoPing = Date.now()
    socket.on('ping', () => {
      ultimoPing = Date.now()
    })
    return setInterval(() => {
      if (Date.now() - ultimoPing > SEM_PING_MS) socket.terminate()
    }, CONFERIR_PING_MS)
  }

  private endereco() {
    const url = new URL('/ws/worker', this.configuracao.ORQUESTRADOR_URL)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    return url
  }
}
