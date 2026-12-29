import { setTimeout as esperar } from 'node:timers/promises'
import { Inject, Injectable, Logger } from '@nestjs/common'
import { idSchema } from '@repo/models'
import { z } from 'zod'
import { BancoService } from '../db/banco.service'
import { ItensRepository } from '../modules/filas/itens.repository'
import { env } from '../env'
import { conferirTopicos, criarConsumidor, TOPICOS } from './kafka'

/** Prazo para o Kafka entregar as partições a este processo. */
const SEGUNDOS_PARA_ENTRAR = 20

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
    await this.confirmarParticoes(consumidor)
  }

  /**
   * Conectar não basta: sem permissão no grupo, a biblioteca só tenta de novo, e os itens ficariam parados
   * enquanto tudo parece certo.
   */
  private async confirmarParticoes(consumidor: ReturnType<typeof criarConsumidor>) {
    for (let i = 0; i < SEGUNDOS_PARA_ENTRAR; i += 1) {
      const total = consumidor.assignment().length
      if (total > 0) {
        this.log.log(`Recebendo itens de ${TOPICOS.itens.nome}, em ${total} partições`)
        return
      }
      await esperar(1000)
    }
    this.log.error(
      `Conectado, mas SEM RECEBER itens de ${TOPICOS.itens.nome}. Confira se o usuário do Kafka tem permissão ` +
        `de leitura (READ) no tópico e no grupo "${env.KAFKA_GRUPO}", e se outro processo já usa esse grupo.`,
    )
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
      const alheios = ids.length > 0 ? await this.itens.contarInexistentes(ids) : 0
      if (alheios > 0)
        this.log.error(
          `${alheios} mensagens são de itens que não existem neste banco. Este processo e a API precisam usar o ` +
            'mesmo DATABASE_URL, e cada ambiente precisa do próprio KAFKA_PREFIXO_TOPICOS.',
        )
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
