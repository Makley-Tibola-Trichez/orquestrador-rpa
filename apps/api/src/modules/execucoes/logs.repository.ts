import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import type { LinhaLog } from '@repo/models'
import { MongoBulkWriteError } from 'mongodb'
import { MongoService } from '../../db/mongo.service'

const DIAS_GUARDADOS = 30
const CHAVE_REPETIDA = 11_000

interface LinhaGravada extends Omit<LinhaLog, 'em'> {
  execucaoId: string
  tentativaId: string
  em: Date
  /** Hora do servidor, que decide quando a linha é apagada. O relógio da VM pode estar errado. */
  gravadaEm: Date
}

/** Log das execuções, no MongoDB: um documento por linha. */
@Injectable()
export class LogsRepository implements OnModuleInit {
  constructor(@Inject(MongoService) private readonly mongo: MongoService) {}

  private get linhas() {
    return this.mongo.colecao<LinhaGravada>('logs')
  }

  async onModuleInit() {
    await this.linhas.createIndex({ tentativaId: 1, sequencia: 1 }, { unique: true })
    // O próprio MongoDB apaga as linhas vencidas
    await this.linhas.createIndex({ gravadaEm: 1 }, { expireAfterSeconds: DIAS_GUARDADOS * 24 * 60 * 60 })
  }

  listar(execucaoId: string, tentativaId: string, depoisDe: number, limite: number) {
    return this.linhas
      .find({ execucaoId, tentativaId, sequencia: { $gt: depoisDe } })
      .project<Pick<LinhaGravada, 'sequencia' | 'em' | 'nivel' | 'texto'>>({
        _id: 0,
        sequencia: 1,
        em: 1,
        nivel: 1,
        texto: 1,
      })
      .sort({ sequencia: 1 })
      .limit(limite)
      .toArray()
  }

  /** Linha repetida (reenviada depois de uma queda) é ignorada pela chave tentativa + sequência. */
  async inserir(linhas: Array<Omit<LinhaGravada, 'gravadaEm'>>) {
    const gravadaEm = new Date()
    try {
      // Sem ordem, uma repetida não impede a gravação das seguintes
      await this.linhas.insertMany(
        linhas.map((linha) => ({ ...linha, gravadaEm })),
        { ordered: false },
      )
    } catch (erro) {
      const erros = erro instanceof MongoBulkWriteError ? [erro.writeErrors].flat() : []
      if (erros.length === 0 || erros.some(({ code }) => code !== CHAVE_REPETIDA)) throw erro
    }
  }

  /** Última linha gravada de cada tentativa; -1 quando não há nenhuma. */
  async ultimasSequencias(tentativaIds: string[]): Promise<Record<string, number>> {
    const pares = tentativaIds.map(async (tentativaId) => {
      const ultima = await this.linhas.findOne({ tentativaId }, { sort: { sequencia: -1 } })
      return [tentativaId, ultima?.sequencia ?? -1] as const
    })
    return Object.fromEntries(await Promise.all(pares))
  }
}
