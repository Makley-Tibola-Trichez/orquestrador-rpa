import { Module } from '@nestjs/common'
import { AlertasModule } from '../alertas/alertas.module'
import { AvisosModule } from '../avisos/avisos.module'
import { EventosController } from './eventos.controller'
import { EventosRepository } from './eventos.repository'
import { EventosService } from './eventos.service'

@Module({
  imports: [AlertasModule, AvisosModule],
  controllers: [EventosController],
  providers: [EventosRepository, EventosService],
  exports: [EventosRepository, EventosService],
})
export class EventosModule {}
