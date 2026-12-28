import { Module } from '@nestjs/common'
import { AgendamentosModule } from '../agendamentos/agendamentos.module'
import { AuditoriaModule } from '../auditoria/auditoria.module'
import { AutomacoesController } from './automacoes.controller'
import { AutomacoesRepository } from './automacoes.repository'
import { AutomacoesService } from './automacoes.service'

@Module({
  imports: [AgendamentosModule, AuditoriaModule],
  controllers: [AutomacoesController],
  providers: [AutomacoesService, AutomacoesRepository],
})
export class AutomacoesModule {}
