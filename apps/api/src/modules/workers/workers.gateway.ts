import { Inject, Injectable, Logger } from '@nestjs/common'
import { type MensagemDoWorker, mensagemDoWorkerSchema } from '@repo/models'
import type { WebSocket } from 'ws'
import { AvisosService } from '../avisos/avisos.service'
import { ConexoesService } from '../conexoes/conexoes.service'
import { MensagensService } from './mensagens.service'
import type { LinhaVm } from './workers.repository'

type Conexao = ReturnType<ConexoesService['abrir']>

/**
 * Equivalente a um controller, só que para o WebSocket das VMs: recebe, valida e encaminha. O que cada
 * mensagem faz está em `MensagensService`.
 */
@Injectable()
export class WorkersGateway {
  private readonly log = new Logger('Workers')

  constructor(
    @Inject(ConexoesService) private readonly conexoes: ConexoesService,
    @Inject(MensagensService) private readonly mensagens: MensagensService,
    @Inject(AvisosService) private readonly avisos: AvisosService,
  ) {}

  conectar(socket: WebSocket, vm: LinhaVm) {
    const conexao = this.conexoes.abrir(vm.id, socket)
    this.log.log(`${vm.nome} conectou`)
    // As mensagens são tratadas em ordem, uma de cada vez
    let fila = Promise.resolve()
    socket.on('message', (dados) => {
      fila = fila
        .then(() => this.receber(vm, conexao, String(dados)))
        .catch((erro: unknown) => {
          this.log.error(`${vm.nome}: ${erro instanceof Error ? erro.stack : String(erro)}`)
          // A VM reconecta e reenvia o que não foi confirmado
          socket.close(1011, 'erro ao processar')
        })
    })
    socket.on('error', () => socket.terminate())
    socket.on('close', () => {
      if (!this.conexoes.fechar(vm.id, socket)) return
      this.log.warn(`${vm.nome} desconectou`)
      this.avisos.avisar({ recurso: 'workers', id: vm.id })
    })
  }

  private async receber(vm: LinhaVm, conexao: Conexao, texto: string) {
    // Sobra de uma conexão que já foi substituída por outra
    if (this.conexoes.obter(vm.id) !== conexao) return
    const leitura = mensagemDoWorkerSchema.safeParse(JSON.parse(texto))
    if (!leitura.success) {
      this.log.warn(`${vm.nome}: mensagem inválida (${leitura.error.issues[0]?.path.join('.')})`)
      return
    }
    await this.encaminhar(vm, leitura.data)
  }

  private encaminhar(vm: LinhaVm, m: MensagemDoWorker) {
    switch (m.tipo) {
      case 'ola':
        return this.mensagens.apresentacao(vm, m)
      case 'sinal':
        return this.mensagens.sinal(vm)
      case 'aceitar':
        return this.mensagens.aceite(vm, m.tentativaId)
      case 'iniciada':
        return this.mensagens.inicio(vm, m.tentativaId, m.pid, new Date(m.em))
      case 'logs':
        return this.mensagens.linhasDeLog(vm, m.tentativaId, m.linhas)
      case 'encerrada':
        return this.mensagens.encerramento(vm, m.tentativaId, m.encerramento)
    }
  }
}
