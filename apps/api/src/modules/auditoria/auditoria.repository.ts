import { Inject, Injectable } from '@nestjs/common'
import { BancoService } from '../../db/banco.service'
import { auditoria } from '../../db/schema'

@Injectable()
export class AuditoriaRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  async inserir(dados: typeof auditoria.$inferInsert) {
    await this.banco.conexao.insert(auditoria).values(dados)
  }
}
