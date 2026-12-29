import pkg from '@confluentinc/kafka-javascript'
import { env } from '../env'

// O pacote é CommonJS: o Node não encontra os nomes se forem importados direto
const { Kafka, logLevel } = pkg.KafkaJS

/** Única porta para o Kafka. Trocar de biblioteca mexe só nesta pasta. */
export const TOPICOS = {
  /** Itens que podem ser liberados. Leva só IDs: o conteúdo fica cifrado no Postgres. */
  itens: { nome: `${env.KAFKA_PREFIXO_TOPICOS}.fila.itens.v1`, particoes: 6, dias: 7 },
  /** Falhas, revisões e mensagens inválidas, para outros sistemas acompanharem. */
  dlq: { nome: `${env.KAFKA_PREFIXO_TOPICOS}.fila.dlq.v1`, particoes: 3, dias: 30 },
}

const ligarKafka = () =>
  new Kafka({
    kafkaJS: {
      clientId: 'orquestrador',
      brokers: env.KAFKA_BROKERS.split(',').map((endereco) => endereco.trim()),
      logLevel: logLevel.ERROR,
      ssl: env.KAFKA_TLS,
      ...(env.KAFKA_USUARIO
        ? {
            sasl: {
              mechanism: env.KAFKA_SASL_MECANISMO,
              username: env.KAFKA_USUARIO,
              password: env.KAFKA_SENHA,
            } as const,
          }
        : {}),
    },
    ...(env.KAFKA_CA_ARQUIVO ? { 'ssl.ca.location': env.KAFKA_CA_ARQUIVO } : {}),
  })

const comAdmin = async <T>(
  operacao: (admin: ReturnType<ReturnType<typeof ligarKafka>['admin']>) => Promise<T>,
) => {
  const admin = ligarKafka().admin()
  await admin.connect()
  try {
    return await operacao(admin)
  } finally {
    await admin.disconnect()
  }
}

export const criarTopicos = () =>
  comAdmin(async (admin) => {
    const existentes = await admin.listTopics()
    const novos = Object.values(TOPICOS).filter(({ nome }) => !existentes.includes(nome))
    if (novos.length > 0)
      await admin.createTopics({
        topics: novos.map(({ nome, particoes, dias }) => ({
          topic: nome,
          numPartitions: particoes,
          replicationFactor: env.KAFKA_REPLICAS,
          configEntries: [{ name: 'retention.ms', value: String(dias * 24 * 60 * 60_000) }],
        })),
      })
    return novos.map(({ nome }) => nome)
  })

/** Falha se algum tópico não existir: consumir de um que não existe ficaria parado sem avisar. */
export const conferirTopicos = () =>
  comAdmin(async (admin) => {
    const existentes = await admin.listTopics()
    const faltam = Object.values(TOPICOS).filter(({ nome }) => !existentes.includes(nome))
    if (faltam.length > 0)
      throw new Error(
        `Crie os tópicos com "pnpm fila:topicos". Faltam: ${faltam.map((t) => t.nome).join(', ')}`,
      )
  })

/** Só confirma o envio depois que todas as cópias gravaram, e não duplica ao tentar de novo. */
export const criarProdutor = () =>
  ligarKafka().producer({
    kafkaJS: { acks: -1, idempotent: true },
    // Kafka fora do ar: desiste logo, porque a mensagem continua guardada na outbox
    'message.timeout.ms': 10_000,
  })

export const criarConsumidor = () =>
  ligarKafka().consumer({
    kafkaJS: { groupId: env.KAFKA_GRUPO, fromBeginning: true, autoCommit: false },
    'js.consumer.max.batch.size': 500,
  })
