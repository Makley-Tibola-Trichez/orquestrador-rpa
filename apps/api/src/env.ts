import { carregarEnv, chaveCifraSchema } from '@repo/servidor'
import { z } from 'zod'

export const env = carregarEnv(
  z.object({
    DATABASE_URL: z.string(),
    /** Banco do log das execuções. */
    MONGO_URL: z.string(),
    API_PORT: z.coerce.number().default(8080),
    WEB_URL: z.url(),
    /** Porta interna do serviço de autenticação, que só aceita conexões deste computador. */
    AUTH_PORT: z.coerce.number().default(3020),
    AUTH_CLIENT_ID: z.string().min(1),
    AUTH_CLIENT_SECRET: z.string().min(16),
    CHAVE_CIFRA: chaveCifraSchema,

    // ---- Filas. Sem KAFKA_BROKERS elas ficam desligadas e o resto funciona igual
    /** Endereços separados por vírgula. */
    KAFKA_BROKERS: z.string().default(''),
    KAFKA_TLS: z.stringbool().default(false),
    /** Arquivo .pem da autoridade que assinou o certificado do Kafka, quando ela é interna da empresa. */
    KAFKA_CA_ARQUIVO: z.string().default(''),
    KAFKA_SASL_MECANISMO: z.enum(['plain', 'scram-sha-256', 'scram-sha-512']).default('plain'),
    /** Com usuário, a conexão usa SASL. */
    KAFKA_USUARIO: z.string().default(''),
    KAFKA_SENHA: z.string().default(''),
    KAFKA_GRUPO: z.string().min(1).default('orquestrador-fila'),
    /** Vem antes de `fila.itens.v1` e `fila.dlq.v1`. */
    KAFKA_PREFIXO_TOPICOS: z.string().min(1).default('rpa'),
    /** Cópias de cada partição. Em produção, normalmente 3. */
    KAFKA_REPLICAS: z.coerce.number().int().min(1).default(1),
    /** Porta das sondas do processo `fila`. */
    FILA_PORT: z.coerce.number().default(8081),
  }),
)
