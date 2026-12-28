import { Controller, Get, Inject } from '@nestjs/common'
import { PainelService } from './painel.service'

@Controller('painel')
export class PainelController {
  constructor(@Inject(PainelService) private readonly servico: PainelService) {}

  @Get()
  montar() {
    return this.servico.montar()
  }
}
