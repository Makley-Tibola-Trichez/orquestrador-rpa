import { Global, Module } from '@nestjs/common'
import { BancoService } from './banco.service'
import { MongoService } from './mongo.service'

/** Global: todo repositório precisa de um banco, então os módulos não repetem este import. */
@Global()
@Module({ providers: [BancoService, MongoService], exports: [BancoService, MongoService] })
export class BancoModule {}
