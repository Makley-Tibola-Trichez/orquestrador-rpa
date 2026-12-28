import { Inject, Injectable } from '@nestjs/common'
import type { VariavelEntrada } from '@repo/models'
import { cifrar } from '@repo/servidor'
import { env } from '../../env'
import { AuditoriaService } from '../auditoria/auditoria.service'
import { SegredosRepository } from './segredos.repository'

/** O valor entra cifrado e nunca volta pela API: só é aberto na hora de enviar a ordem à VM. */
@Injectable()
export class SegredosService {
  constructor(
    @Inject(SegredosRepository) private readonly repositorio: SegredosRepository,
    @Inject(AuditoriaService) private readonly auditoria: AuditoriaService,
  ) {}

  listar() {
    return this.repositorio.listar()
  }

  async gravar({ nome, valor }: VariavelEntrada, autor: string) {
    await this.auditoria.registrar(autor, 'segredo.gravar', nome)
    return this.repositorio.gravar(nome, cifrar(valor, env.CHAVE_CIFRA))
  }

  async remover(id: string, autor: string) {
    const segredo = await this.repositorio.remover(id)
    if (segredo) await this.auditoria.registrar(autor, 'segredo.remover', segredo.nome)
  }
}
