import { Logger } from '@nestjs/common'
import { env } from './env'
import { criarTopicos } from './fila/kafka'

/** Cria os tópicos que faltam e termina. Nunca altera os que já existem. */
if (!env.KAFKA_BROKERS) throw new Error('Configure KAFKA_BROKERS para criar os tópicos')
const criados = await criarTopicos()
Logger.log(criados.length > 0 ? `Criados: ${criados.join(', ')}` : 'Todos os tópicos já existem', 'Tópicos')
process.exit(0)
