import { Controller, Get, Inject, Module } from '@nestjs/common'
import { BancoModule } from '../db/banco.module'
import { BancoService } from '../db/banco.service'
import { ItensRepository } from '../modules/filas/itens.repository'
import { ConsumidorService } from './consumidor.service'
import { PublicadorService } from './publicador.service'

/** As mesmas sondas da API. O Kafka fora do ar não reprova nenhuma: reiniciar este processo não o conserta. */
@Controller('internal/health')
class SaudeController {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  @Get()
  vivo() {
    return { ok: true }
  }

  @Get('ready')
  async pronto() {
    await this.banco.conferir()
    return { ok: true }
  }
}

@Module({
  imports: [BancoModule],
  controllers: [SaudeController],
  providers: [ConsumidorService, ItensRepository, PublicadorService],
})
export class FilaModule {}
