import { Inject, Injectable } from '@nestjs/common'
import type { ProcessoEntrada } from '@repo/models'
import { naoEncontrado } from '@repo/servidor'
import { ProcessosRepository } from './processos.repository'

@Injectable()
export class ProcessosService {
  constructor(@Inject(ProcessosRepository) private readonly repositorio: ProcessosRepository) {}

  listar() {
    return this.repositorio.listar()
  }

  criar(dados: ProcessoEntrada) {
    return this.repositorio.inserir(dados)
  }

  async alterar(id: string, dados: ProcessoEntrada) {
    const alterado = await this.repositorio.atualizar(id, dados)
    if (!alterado) throw naoEncontrado('Processo')
    return alterado
  }

  /** Registro em uso é recusado pelo banco (chave estrangeira) e chega à tela como erro 409. */
  remover(id: string) {
    return this.repositorio.remover(id)
  }
}
