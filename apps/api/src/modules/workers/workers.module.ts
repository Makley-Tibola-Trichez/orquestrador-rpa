import { Module } from '@nestjs/common'
import { AuditoriaModule } from '../auditoria/auditoria.module'
import { AutenticacaoModule } from '../autenticacao/autenticacao.module'
import { AvisosModule } from '../avisos/avisos.module'
import { ConexoesModule } from '../conexoes/conexoes.module'
import { EventosModule } from '../eventos/eventos.module'
import { ExecucoesModule } from '../execucoes/execucoes.module'
import { MensagensService } from './mensagens.service'
import { WorkersController } from './workers.controller'
import { WorkersGateway } from './workers.gateway'
import { WorkersRepository } from './workers.repository'
import { WorkersService } from './workers.service'

@Module({
  imports: [
    AuditoriaModule,
    AutenticacaoModule,
    AvisosModule,
    ConexoesModule,
    EventosModule,
    ExecucoesModule,
  ],
  controllers: [WorkersController],
  providers: [MensagensService, WorkersGateway, WorkersRepository, WorkersService],
  exports: [WorkersGateway, WorkersService],
})
export class WorkersModule {}
