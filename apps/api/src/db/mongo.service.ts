import { Injectable, type OnApplicationShutdown } from '@nestjs/common'
import { type Document, MongoClient } from 'mongodb'
import { env } from '../env'

/**
 * MongoDB, usado só para o log das execuções: são muitas linhas, gravadas o tempo todo e nunca alteradas,
 * que pesariam no Postgres. O estado das execuções continua no Postgres, com transações (`BancoService`).
 */
@Injectable()
export class MongoService implements OnApplicationShutdown {
  // Conecta no primeiro uso e reconecta sozinho
  private readonly cliente = new MongoClient(env.MONGO_URL, { serverSelectionTimeoutMS: 5000 })

  colecao<T extends Document>(nome: string) {
    return this.cliente.db().collection<T>(nome)
  }

  async responde() {
    try {
      await this.cliente.db().command({ ping: 1 })
      return true
    } catch {
      return false
    }
  }

  onApplicationShutdown() {
    return this.cliente.close()
  }
}
