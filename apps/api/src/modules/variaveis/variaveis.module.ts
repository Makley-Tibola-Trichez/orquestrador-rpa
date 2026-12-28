import { Module } from '@nestjs/common'
import { VariaveisController } from './variaveis.controller'
import { VariaveisRepository } from './variaveis.repository'
import { VariaveisService } from './variaveis.service'

@Module({ controllers: [VariaveisController], providers: [VariaveisRepository, VariaveisService] })
export class VariaveisModule {}
