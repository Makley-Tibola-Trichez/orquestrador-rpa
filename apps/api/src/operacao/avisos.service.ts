import { Injectable } from '@nestjs/common'
import type { AvisoPainel } from '@repo/models'
import type { WebSocket } from 'ws'

/** Navegadores conectados. O socket só diz o que mudou; os dados válidos são sempre os do REST. */
@Injectable()
export class AvisosService {
  private readonly clientes = new Map<WebSocket, { usuarioId: string; tokenHash: string }>()

  registrar(socket: WebSocket, dono: { usuarioId: string; tokenHash: string; expiraEm: Date }) {
    this.clientes.set(socket, dono)
    const prazo = setTimeout(
      () => socket.close(4001, 'sessão expirada'),
      dono.expiraEm.getTime() - Date.now(),
    )
    socket.on('close', () => {
      clearTimeout(prazo)
      this.clientes.delete(socket)
    })
  }

  avisar(aviso: AvisoPainel) {
    const texto = JSON.stringify(aviso)
    // Navegador lento perde avisos em vez de acumular memória; ele também consulta de tempos em tempos
    for (const socket of this.clientes.keys())
      if (socket.readyState === socket.OPEN && socket.bufferedAmount < 1_000_000) socket.send(texto)
  }

  desconectar(filtro: { usuarioId?: string; tokenHash?: string }) {
    for (const [socket, dono] of this.clientes)
      if (dono.usuarioId === filtro.usuarioId || dono.tokenHash === filtro.tokenHash)
        socket.close(4001, 'sessão encerrada')
  }
}
