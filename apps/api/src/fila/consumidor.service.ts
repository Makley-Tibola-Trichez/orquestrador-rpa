import { Inject, Injectable, Logger } from '@nestjs/common'
import { idSchema } from '@repo/models'
import { z } from 'zod'
import { BancoService } from '../db/banco.service'
import { ItensRepository } from '../modules/filas/itens.repository'
import { conferirTopicos, criarConsumidor, TOPICOS } from './kafka'

const mensagemSchema = z.object({ itemId: idSchema })

const lerItemId = (valor: Buffer | null) => {
  try {
    return mensagemSchema.parse(JSON.parse(String(valor))).itemId
  } catch {
    return undefined
  }
}

/**
 * Libera os itens que chegam pelo Kafka. É tudo o que o consumo faz, em milissegundos: quem decide quando e em
 * qual VM cada item roda é o Postgres. Por isso uma execução longa nunca segura uma partição, e o número de
 * partições não limita quantos itens rodam juntos.
 */
@Injectable()
export class ConsumidorService {
  private readonly log = new Logger('Consumidor')
  private consumidor?: ReturnType<typeof criarConsumidor>

  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(ItensRepository) private readonly itens: ItensRepository,
  ) {}

  /** Lança erro se o Kafka não responder. Depois de ligado, a biblioteca reconecta sozinha. */
  async ligar() {
    await conferirTopicos()
    const consumidor = criarConsumidor()
    await consumidor.connect()
    this.consumidor = consumidor
    await consumidor.subscribe({ topics: [TOPICOS.itens.nome] })
    await consumidor.run({
      eachBatchAutoResolve: false,
      eachBatch: async ({ batch, resolveOffset }) => {
        const ultima = batch.messages.at(-1)
        if (!ultima) return
        await this.receber(batch.topic, batch.partition, batch.messages)
        // Só depois da transação. Se cair antes daqui, o lote volta e não muda nada
        resolveOffset(ultima.offset)
        const offset = String(BigInt(ultima.offset) + 1n)
        await consumidor.commitOffsets([{ topic: batch.topic, partition: batch.partition, offset }])
      },
    })
    this.log.log(`Recebendo itens de ${TOPICOS.itens.nome}`)
  }

  async parar() {
    await this.consumidor?.disconnect()
  }

  private async receber(
    topico: string,
    particao: number,
    mensagens: Array<{ offset: string; value: Buffer | null }>,
  ) {
    const lidas = mensagens.map(({ offset, value }) => ({ offset, itemId: lerItemId(value) }))
    const ids = lidas.flatMap(({ itemId }) => itemId ?? [])
    const invalidas = lidas.filter(({ itemId }) => !itemId)
    await this.banco.transacao(async () => {
      if (ids.length > 0) await this.itens.liberar(ids)
      await this.itens.anunciar(
        invalidas.map(({ offset }) => ({
          topico: 'dlq',
          chave: `${topico}-${particao}-${offset}`,
          conteudo: { motivo: 'Mensagem inválida', topico, particao, offset },
        })),
      )
    })
    if (invalidas.length > 0) this.log.error(`${invalidas.length} mensagens inválidas foram para a DLQ`)
  }
}
