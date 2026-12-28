import { Module } from '@nestjs/common'
import { AgendamentosModule } from '../agendamentos/agendamentos.module'
import { AuditoriaModule } from '../auditoria/auditoria.module'
import { ExecucoesModule } from '../execucoes/execucoes.module'
import { AutomacoesController } from './automacoes.controller'
import { AutomacoesRepository } from './automacoes.repository'
import { AutomacoesService } from './automacoes.service'

@Module({
  imports: [AgendamentosModule, AuditoriaModule, ExecucoesModule],
  controllers: [AutomacoesController],
  providers: [AutomacoesService, AutomacoesRepository],
})
export class AutomacoesModule {}
