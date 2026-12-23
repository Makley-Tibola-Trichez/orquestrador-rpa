import { Injectable } from '@nestjs/common'
import type { MensagemDaApi } from '@repo/models'
import type { WebSocket } from 'ws'

interface Conexao {
  socket: WebSocket
  /** Só recebe execuções depois do `ola` conferido. */
  pronta: boolean
  /** Tentativas que a VM informou estar executando, mesmo que o servidor já as tenha encerrado. */
  vivas: Set<string>
}

/** VMs conectadas a esta instância da API. */
@Injectable()
export class ConexoesService {
  private readonly porWorker = new Map<string, Conexao>()

  abrir(workerId: string, socket: WebSocket) {
    this.porWorker.get(workerId)?.socket.close(4000, 'substituída por outra conexão')
    const conexao: Conexao = { socket, pronta: false, vivas: new Set() }
    this.porWorker.set(workerId, conexao)
    return conexao
  }

  fechar(workerId: string, socket: WebSocket) {
    if (this.porWorker.get(workerId)?.socket !== socket) return false
    return this.porWorker.delete(workerId)
  }

  derrubar(workerId: string) {
    this.porWorker.get(workerId)?.socket.close(4003, 'acesso revogado')
    this.porWorker.delete(workerId)
  }

  obter(workerId: string) {
    return this.porWorker.get(workerId)
  }

  prontas() {
    return [...this.porWorker].filter(([, c]) => c.pronta && c.socket.readyState === c.socket.OPEN)
  }

  enviar(workerId: string, mensagem: MensagemDaApi) {
    const conexao = this.porWorker.get(workerId)
    if (!conexao || conexao.socket.readyState !== conexao.socket.OPEN) return false
    conexao.socket.send(JSON.stringify(mensagem))
    return true
  }
}
