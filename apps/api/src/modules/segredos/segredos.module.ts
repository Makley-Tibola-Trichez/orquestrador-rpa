import { Module } from '@nestjs/common'
import { AuditoriaModule } from '../auditoria/auditoria.module'
import { SegredosController } from './segredos.controller'
import { SegredosRepository } from './segredos.repository'
import { SegredosService } from './segredos.service'

@Module({
  imports: [AuditoriaModule],
  controllers: [SegredosController],
  providers: [SegredosRepository, SegredosService],
})
export class SegredosModule {}
