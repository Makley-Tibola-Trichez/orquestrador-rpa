import { Module } from '@nestjs/common'
import { AvisosService } from './avisos.service'

@Module({ providers: [AvisosService], exports: [AvisosService] })
export class AvisosModule {}
