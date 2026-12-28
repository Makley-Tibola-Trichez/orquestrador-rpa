import { Inject, Injectable } from '@nestjs/common'
import type { PoolEntrada } from '@repo/models'
import { naoEncontrado } from '@repo/servidor'
import { DespachoService } from '../execucoes/despacho.service'
import { PoolsRepository } from './pools.repository'

@Injectable()
export class PoolsService {
  constructor(
    @Inject(PoolsRepository) private readonly repositorio: PoolsRepository,
    @Inject(DespachoService) private readonly despacho: DespachoService,
  ) {}

  listar() {
    return this.repositorio.listar()
  }

  criar(dados: PoolEntrada) {
    return this.repositorio.inserir(dados)
  }

  async alterar(id: string, dados: PoolEntrada) {
    const alterado = await this.repositorio.atualizar(id, dados)
    if (!alterado) throw naoEncontrado('Pool')
    // Mais vagas ou fim da pausa podem liberar o que estava na fila
    void this.despacho.despachar()
    return alterado
  }

  /** Registro em uso é recusado pelo banco (chave estrangeira) e chega à tela como erro 409. */
  remover(id: string) {
    return this.repositorio.remover(id)
  }
}
