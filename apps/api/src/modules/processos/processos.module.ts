import { Module } from '@nestjs/common'
import { ProcessosController } from './processos.controller'
import { ProcessosRepository } from './processos.repository'
import { ProcessosService } from './processos.service'

@Module({ controllers: [ProcessosController], providers: [ProcessosService, ProcessosRepository] })
export class ProcessosModule {}
