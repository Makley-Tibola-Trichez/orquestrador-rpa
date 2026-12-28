import { Inject, Injectable } from '@nestjs/common'
import { AuditoriaRepository } from './auditoria.repository'

/** Quem fez o quê nas ações sensíveis. */
@Injectable()
export class AuditoriaService {
  constructor(@Inject(AuditoriaRepository) private readonly repositorio: AuditoriaRepository) {}

  registrar(autor: string, acao: string, alvo: string) {
    return this.repositorio.inserir({ autor, acao, alvo })
  }
}
