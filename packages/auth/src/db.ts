import { boolean, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const usuarios = pgTable('usuarios', {
  id: uuid().primaryKey().defaultRandom(),
  nome: text().notNull(),
  email: text().notNull().unique(),
  senhaHash: text().notNull(),
  ativo: boolean().notNull().default(true),
  criadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
})

/** Clientes OAuth2: a API (login de pessoas e administração) e cada VM (Client Credentials). */
export const clientes = pgTable('clientes', {
  id: text().primaryKey(),
  nome: text().notNull(),
  segredoHash: text().notNull(),
  escopos: text().array().notNull(),
  redirecionamentos: text().array().notNull().default([]),
  ativo: boolean().notNull().default(true),
  criadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
})

/** Códigos do Authorization Code: uso único, 60 segundos, só o hash é guardado. */
export const codigos = pgTable('codigos', {
  hash: text().primaryKey(),
  clienteId: text()
    .notNull()
    .references(() => clientes.id, { onDelete: 'cascade' }),
  usuarioId: uuid()
    .notNull()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  redirecionamento: text().notNull(),
  desafio: text().notNull(),
  expiraEm: timestamp({ withTimezone: true }).notNull(),
})

/** Chave de assinatura dos tokens. A parte privada fica cifrada com CHAVE_CIFRA. */
export const chaves = pgTable('chaves', {
  id: text().primaryKey(),
  publica: jsonb().$type<Record<string, unknown>>().notNull(),
  privadaCifrada: text().notNull(),
})
