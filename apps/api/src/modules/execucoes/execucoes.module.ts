import { Module } from '@nestjs/common'
import { AvisosModule } from '../avisos/avisos.module'
import { ConexoesModule } from '../conexoes/conexoes.module'
import { EventosModule } from '../eventos/eventos.module'
import { CicloDeVidaService } from './ciclo-de-vida.service'
import { DespachoRepository } from './despacho.repository'
import { DespachoService } from './despacho.service'
import { ExecucoesController } from './execucoes.controller'
import { ExecucoesRepository } from './execucoes.repository'
import { ExecucoesService } from './execucoes.service'
import { LogsRepository } from './logs.repository'
import { PrazosService } from './prazos.service'
import { TentativasRepository } from './tentativas.repository'

/** O coração do sistema: estado das execuções, distribuição entre as VMs e prazos. */
@Module({
  imports: [AvisosModule, ConexoesModule, EventosModule],
  controllers: [ExecucoesController],
  providers: [
    CicloDeVidaService,
    DespachoRepository,
    DespachoService,
    ExecucoesRepository,
    ExecucoesService,
    LogsRepository,
    PrazosService,
    TentativasRepository,
  ],
  exports: [
    CicloDeVidaService,
    DespachoService,
    ExecucoesRepository,
    LogsRepository,
    PrazosService,
    TentativasRepository,
  ],
})
export class ExecucoesModule {}
