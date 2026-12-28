import { Module } from '@nestjs/common'
import { AuditoriaModule } from '../auditoria/auditoria.module'
import { AutenticacaoModule } from '../autenticacao/autenticacao.module'
import { SessaoModule } from '../sessao/sessao.module'
import { UsuariosController } from './usuarios.controller'
import { UsuariosService } from './usuarios.service'

@Module({
  imports: [AuditoriaModule, AutenticacaoModule, SessaoModule],
  controllers: [UsuariosController],
  providers: [UsuariosService],
})
export class UsuariosModule {}
