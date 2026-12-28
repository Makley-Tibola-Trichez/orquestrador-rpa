import { Global, Module } from '@nestjs/common'
import { BancoService } from './banco.service'

/** Global: todo repositório precisa do banco, então os módulos não repetem este import. */
@Global()
@Module({ providers: [BancoService], exports: [BancoService] })
export class BancoModule {}
