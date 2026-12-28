import { Module } from '@nestjs/common'
import { AuditoriaModule } from '../auditoria/auditoria.module'
import { AutenticacaoModule } from '../autenticacao/autenticacao.module'
import { IntegracoesController } from './integracoes.controller'
import { IntegracoesRepository } from './integracoes.repository'
import { IntegracoesService } from './integracoes.service'

@Module({
  imports: [AuditoriaModule, AutenticacaoModule],
  controllers: [IntegracoesController],
  providers: [IntegracoesRepository, IntegracoesService],
  exports: [IntegracoesRepository],
})
export class IntegracoesModule {}
