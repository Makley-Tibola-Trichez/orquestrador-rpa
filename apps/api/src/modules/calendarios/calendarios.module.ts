import { Module } from '@nestjs/common'
import { AgendamentosModule } from '../agendamentos/agendamentos.module'
import { CalendariosController } from './calendarios.controller'
import { CalendariosRepository } from './calendarios.repository'
import { CalendariosService } from './calendarios.service'

@Module({
  imports: [AgendamentosModule],
  controllers: [CalendariosController],
  providers: [CalendariosService, CalendariosRepository],
})
export class CalendariosModule {}
