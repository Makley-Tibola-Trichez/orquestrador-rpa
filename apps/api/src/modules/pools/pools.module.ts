import { Module } from '@nestjs/common'
import { ExecucoesModule } from '../execucoes/execucoes.module'
import { PoolsController } from './pools.controller'
import { PoolsRepository } from './pools.repository'
import { PoolsService } from './pools.service'

@Module({
  imports: [ExecucoesModule],
  controllers: [PoolsController],
  providers: [PoolsService, PoolsRepository],
})
export class PoolsModule {}
