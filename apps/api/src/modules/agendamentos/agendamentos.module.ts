import { Module } from '@nestjs/common'
import { ExecucoesModule } from '../execucoes/execucoes.module'
import { AgendamentosController } from './agendamentos.controller'
import { AgendamentosRepository } from './agendamentos.repository'
import { AgendamentosService } from './agendamentos.service'
import { BloqueiosService } from './bloqueios.service'
import { GeradorService } from './gerador.service'
import { ProjecaoService } from './projecao.service'

@Module({
  imports: [ExecucoesModule],
  controllers: [AgendamentosController],
  providers: [AgendamentosRepository, AgendamentosService, BloqueiosService, GeradorService, ProjecaoService],
  exports: [AgendamentosService, GeradorService, ProjecaoService],
})
export class AgendamentosModule {}
