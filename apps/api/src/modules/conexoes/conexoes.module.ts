import { Module } from '@nestjs/common'
import { ConexoesService } from './conexoes.service'

/** Separado de `workers` porque o despacho também precisa falar com as VMs. */
@Module({ providers: [ConexoesService], exports: [ConexoesService] })
export class ConexoesModule {}
