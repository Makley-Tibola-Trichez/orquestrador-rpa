import { Controller, Get, Inject } from '@nestjs/common'
import { BancoService } from '../../db/banco.service'
import { Publico } from '../sessao/sessao.guard'

/** Para o monitoramento: `vivo` diz que o processo responde; `pronto`, que o banco também. */
@Publico()
@Controller('saude')
export class SaudeController {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  @Get('vivo')
  vivo() {
    return { ok: true }
  }

  @Get('pronto')
  async pronto() {
    await this.banco.conferir()
    return { ok: true }
  }
}
