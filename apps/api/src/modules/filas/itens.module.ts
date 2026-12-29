import { Module } from '@nestjs/common'
import { AvisosModule } from '../avisos/avisos.module'
import { EventosModule } from '../eventos/eventos.module'
import { ItensRepository } from './itens.repository'
import { ItensService } from './itens.service'

/** Separado de `FilasModule` porque as execuções dependem dos itens, e as telas de fila, das execuções. */
@Module({
  imports: [AvisosModule, EventosModule],
  providers: [ItensRepository, ItensService],
  exports: [ItensRepository, ItensService],
})
export class ItensModule {}
