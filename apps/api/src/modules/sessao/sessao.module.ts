import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { AutenticacaoModule } from '../autenticacao/autenticacao.module'
import { AvisosModule } from '../avisos/avisos.module'
import { SessaoController } from './sessao.controller'
import { GuardaSessao } from './sessao.guard'
import { SessaoRepository } from './sessao.repository'
import { SessaoService } from './sessao.service'

@Module({
  imports: [AutenticacaoModule, AvisosModule],
  controllers: [SessaoController],
  providers: [
    SessaoRepository,
    SessaoService,
    // APP_GUARD vale para a API inteira, não só para este módulo
    { provide: APP_GUARD, useClass: GuardaSessao },
  ],
  exports: [SessaoService],
})
export class SessaoModule {}
