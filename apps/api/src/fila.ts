import 'reflect-metadata'
import { setTimeout as esperar } from 'node:timers/promises'
import { Logger } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { FiltroErros } from '@repo/servidor'
import { env } from './env'
import { ConsumidorService } from './fila/consumidor.service'
import { FilaModule } from './fila/fila.module'
import { PublicadorService } from './fila/publicador.service'

/**
 * Processo que liga o Postgres ao Kafka: envia as mensagens da outbox e libera os itens que chegam. Fica fora
 * da API para que um problema no Kafka, ou na biblioteca dele, nunca alcance as execuções agendadas.
 *
 * Usa a mesma imagem e o mesmo `.env` da API, que precisa subir antes por ser quem atualiza o banco.
 */
if (!env.KAFKA_BROKERS) throw new Error('Configure KAFKA_BROKERS para ligar as filas')

const log = new Logger('Fila')
const app = await NestFactory.create(FilaModule, { logger: ['error', 'warn', 'log'] })
app.setGlobalPrefix('api')
app.useGlobalFilters(new FiltroErros())
await app.listen(env.FILA_PORT)
log.log(`Sondas em http://localhost:${env.FILA_PORT}/api/internal/health`)

const publicador = app.get(PublicadorService)
const consumidor = app.get(ConsumidorService)
const parada = new AbortController()

/** Repete para sempre, uma volta por vez. Um erro só atrasa a volta seguinte. */
const repetir = async (intervaloMs: number, tarefa: () => Promise<void>) => {
  while (!parada.signal.aborted) {
    try {
      await tarefa()
      await esperar(intervaloMs)
    } catch (erro) {
      log.error(erro)
      await esperar(5000)
    }
  }
}

const ligarConsumidor = async () => {
  for (;;)
    try {
      return await consumidor.ligar()
    } catch (erro) {
      log.error(erro)
      await consumidor.parar().catch(() => undefined)
      await esperar(5000)
    }
}

const encerrar = async () => {
  if (parada.signal.aborted) return
  parada.abort()
  // O que estiver no meio volta sozinho depois: nada é confirmado antes da hora
  await Promise.race([
    Promise.allSettled([consumidor.parar(), publicador.parar()]).then(() => app.close()),
    esperar(10_000),
  ])
  process.exit(0)
}
process.on('SIGTERM', () => void encerrar())
process.on('SIGINT', () => void encerrar())

void repetir(300, () => publicador.publicarTudo())
void repetir(60_000, () => publicador.conciliar())
await ligarConsumidor()
