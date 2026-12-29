import { Module } from '@nestjs/common'
import { AuditoriaModule } from '../auditoria/auditoria.module'
import { AutenticacaoModule } from '../autenticacao/autenticacao.module'
import { AvisosModule } from '../avisos/avisos.module'
import { ExecucoesModule } from '../execucoes/execucoes.module'
import { IntegracoesModule } from '../integracoes/integracoes.module'
import { SessaoModule } from '../sessao/sessao.module'
import { FilasController } from './filas.controller'
import { FilasRepository } from './filas.repository'
import { FilasService } from './filas.service'
import { ItensModule } from './itens.module'

@Module({
  imports: [
    AuditoriaModule,
    AutenticacaoModule,
    AvisosModule,
    ExecucoesModule,
    IntegracoesModule,
    ItensModule,
    SessaoModule,
  ],
  controllers: [FilasController],
  providers: [FilasRepository, FilasService],
})
export class FilasModule {}
