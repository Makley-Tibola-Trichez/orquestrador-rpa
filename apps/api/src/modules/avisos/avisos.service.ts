import { Inject, Injectable } from '@nestjs/common'
import type { AvisoPainel } from '@repo/models'
import type { WebSocket } from 'ws'
import { BancoService } from '../../db/banco.service'

/** Navegadores conectados. O socket só diz o que mudou; os dados válidos são sempre os do REST. */
@Injectable()
export class AvisosService {
  private readonly clientes = new Map<WebSocket, { usuarioId: string; tokenHash: string }>()

  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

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

  /** Dentro de uma transação, espera a confirmação e junta avisos iguais num só. */
  avisar(aviso: AvisoPainel) {
    this.banco.aoConfirmar(() => this.transmitir(aviso), `aviso:${aviso.recurso}:${aviso.id ?? ''}`)
  }

  desconectar(filtro: { usuarioId?: string; tokenHash?: string }) {
    for (const [socket, dono] of this.clientes)
      if (dono.usuarioId === filtro.usuarioId || dono.tokenHash === filtro.tokenHash)
        socket.close(4001, 'sessão encerrada')
  }

  private transmitir(aviso: AvisoPainel) {
    const texto = JSON.stringify(aviso)
    // Navegador lento perde avisos em vez de acumular memória; ele também consulta de tempos em tempos
    for (const socket of this.clientes.keys())
      if (socket.readyState === socket.OPEN && socket.bufferedAmount < 1_000_000) socket.send(texto)
  }
}
