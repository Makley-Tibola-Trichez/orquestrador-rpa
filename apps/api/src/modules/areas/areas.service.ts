import { Inject, Injectable } from '@nestjs/common'
import type { AreaEntrada } from '@repo/models'
import { naoEncontrado } from '@repo/servidor'
import { AreasRepository } from './areas.repository'

@Injectable()
export class AreasService {
  constructor(@Inject(AreasRepository) private readonly repositorio: AreasRepository) {}

  listar() {
    return this.repositorio.listar()
  }

  criar(dados: AreaEntrada) {
    return this.repositorio.inserir(dados)
  }

  async alterar(id: string, dados: AreaEntrada) {
    const alterado = await this.repositorio.atualizar(id, dados)
    if (!alterado) throw naoEncontrado('Área')
    return alterado
  }

  /** Registro em uso é recusado pelo banco (chave estrangeira) e chega à tela como erro 409. */
  remover(id: string) {
    return this.repositorio.remover(id)
  }
}
