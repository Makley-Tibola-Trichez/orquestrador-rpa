import { Controller, Get, Inject } from '@nestjs/common'
import { BancoService } from '../../db/banco.service'
import { MongoService } from '../../db/mongo.service'
import { Publico } from '../sessao/sessao.guard'

/**
 * Sondas do Kubernetes. `/api/internal/health` (liveness) diz que o processo responde, sem olhar os bancos:
 * reiniciar a API não conserta um banco fora do ar. `/api/internal/health/ready` (readiness) exige também o
 * Postgres. O MongoDB só é informado: sem ele as telas funcionam, e as VMs guardam o log para enviar depois.
 */
@Publico()
@Controller('internal/health')
export class SaudeController {
  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(MongoService) private readonly mongo: MongoService,
  ) {}

  @Get()
  vivo() {
    return { ok: true }
  }

  @Get('ready')
  async pronto() {
    await this.banco.conferir()
    return { ok: true, logs: await this.mongo.responde() }
  }
}
