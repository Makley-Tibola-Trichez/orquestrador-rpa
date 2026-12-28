import { Module } from '@nestjs/common'
import { AgendamentosModule } from '../agendamentos/agendamentos.module'
import { AlertasModule } from '../alertas/alertas.module'
import { EventosModule } from '../eventos/eventos.module'
import { ExecucoesModule } from '../execucoes/execucoes.module'
import { ItensModule } from '../filas/itens.module'
import { SessaoModule } from '../sessao/sessao.module'
import { WorkersModule } from '../workers/workers.module'
import { RotinasService } from './rotinas.service'

@Module({
  imports: [
    AgendamentosModule,
    AlertasModule,
    EventosModule,
    ExecucoesModule,
    ItensModule,
    SessaoModule,
    WorkersModule,
  ],
  providers: [RotinasService],
})
export class RotinasModule {}
