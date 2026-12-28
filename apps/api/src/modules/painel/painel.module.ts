import { Module } from '@nestjs/common'
import { EventosModule } from '../eventos/eventos.module'
import { PainelController } from './painel.controller'
import { PainelRepository } from './painel.repository'
import { PainelService } from './painel.service'

@Module({
  imports: [EventosModule],
  controllers: [PainelController],
  providers: [PainelRepository, PainelService],
})
export class PainelModule {}
