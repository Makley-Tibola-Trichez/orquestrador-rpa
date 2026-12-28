import { Inject, Injectable } from '@nestjs/common'
import type { VariavelEntrada } from '@repo/models'
import { VariaveisRepository } from './variaveis.repository'

/** Valores comuns entregues a todas as automações como variáveis de ambiente. */
@Injectable()
export class VariaveisService {
  constructor(@Inject(VariaveisRepository) private readonly repositorio: VariaveisRepository) {}

  listar() {
    return this.repositorio.listar()
  }

  gravar(dados: VariavelEntrada) {
    return this.repositorio.gravar(dados)
  }

  remover(id: string) {
    return this.repositorio.remover(id)
  }
}
