import { Module } from '@nestjs/common'
import { AvisosModule } from '../avisos/avisos.module'
import { ConexoesModule } from '../conexoes/conexoes.module'
import { EventosModule } from '../eventos/eventos.module'
import { ItensModule } from '../filas/itens.module'
import { CicloDeVidaService } from './ciclo-de-vida.service'
import { DespachoFilaService } from './despacho-fila.service'
import { DespachoRepository } from './despacho.repository'
import { DespachoService } from './despacho.service'
import { ExecucoesController } from './execucoes.controller'
import { ExecucoesRepository } from './execucoes.repository'
import { ExecucoesService } from './execucoes.service'
import { LogsRepository } from './logs.repository'
import { OcupacaoService } from './ocupacao.service'
import { OrdemService } from './ordem.service'
import { PrazosService } from './prazos.service'
import { TentativasRepository } from './tentativas.repository'

/** O coração do sistema: estado das execuções, distribuição entre as VMs e prazos. */
@Module({
  imports: [AvisosModule, ConexoesModule, EventosModule, ItensModule],
  controllers: [ExecucoesController],
  providers: [
    CicloDeVidaService,
    DespachoFilaService,
    DespachoRepository,
    DespachoService,
    ExecucoesRepository,
    ExecucoesService,
    LogsRepository,
    OcupacaoService,
    OrdemService,
    PrazosService,
    TentativasRepository,
  ],
  exports: [
    CicloDeVidaService,
    DespachoFilaService,
    DespachoService,
    ExecucoesRepository,
    LogsRepository,
    PrazosService,
    TentativasRepository,
  ],
})
export class ExecucoesModule {}
