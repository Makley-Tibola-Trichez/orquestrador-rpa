import { Module } from '@nestjs/common'
import { AuthClienteService } from './auth-cliente.service'

@Module({ providers: [AuthClienteService], exports: [AuthClienteService] })
export class AutenticacaoModule {}
