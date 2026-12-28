import type { EstadoExecucao, Parametros, Resultado, TipoAgendamento, TipoEvento } from '@repo/models'
import { sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  bigserial,
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

const id = () => uuid().primaryKey().defaultRandom()
const instante = () => timestamp({ withTimezone: true })
const criadoEm = () => instante().notNull().defaultNow()

export const areas = pgTable('areas', {
  id: id(),
  nome: text().notNull().unique(),
  ativo: boolean().notNull().default(true),
})

export const processos = pgTable('processos', {
  id: id(),
  nome: text().notNull().unique(),
  descricao: text().notNull().default(''),
  tempoManualMin: doublePrecision().notNull(),
  ativo: boolean().notNull().default(true),
})

export const automacoes = pgTable('automacoes', {
  id: id(),
  nome: text().notNull().unique(),
  descricao: text().notNull().default(''),
  areaId: uuid()
    .notNull()
    .references(() => areas.id),
  processoId: uuid()
    .notNull()
    .references(() => processos.id),
  origemCodigo: text().$type<'git' | 'pasta'>().notNull().default('git'),
  gitlabUrl: text().notNull().default(''),
  gitReferencia: text().notNull().default('main'),
  gitSegredoId: uuid().references((): AnyPgColumn => segredos.id),
  pastaLocal: text().notNull().default(''),
  diretorio: text().notNull().default(''),
  preparacao: text().notNull().default(''),
  comando: text().notNull().default(''),
  cancelamentoCooperativo: boolean().notNull().default(false),
  mostrarJanela: boolean().notNull().default(false),
  codigosSemRetentativa: text().notNull().default(''),
  limite: integer().notNull().default(1),
  tempoLimiteMin: integer().notNull().default(60),
  retentativas: integer().notNull().default(0),
  esperaRetentativaS: integer().notNull().default(60),
  ativo: boolean().notNull().default(true),
})

export const pools = pgTable('pools', {
  id: id(),
  nome: text().notNull().unique(),
  descricao: text().notNull().default(''),
  limitePorVm: integer().notNull().default(1),
  pausado: boolean().notNull().default(false),
})

export const workers = pgTable('workers', {
  id: id(),
  nome: text().notNull().unique(),
  poolId: uuid()
    .notNull()
    .references(() => pools.id),
  clientId: text().notNull().unique(),
  ativo: boolean().notNull().default(true),
  pausado: boolean().notNull().default(false),
  maquina: text(),
  versao: text(),
  ultimoSinalEm: instante(),
  offlineAvisado: boolean().notNull().default(true),
})

export const calendarios = pgTable('calendarios', {
  id: id(),
  nome: text().notNull().unique(),
  bloqueiaFimDeSemana: boolean().notNull().default(true),
  dias: jsonb().$type<Array<{ dia: string; descricao: string }>>().notNull().default([]),
})

export const agendamentos = pgTable(
  'agendamentos',
  {
    id: id(),
    nome: text().notNull(),
    automacaoId: uuid()
      .notNull()
      .references(() => automacoes.id),
    poolId: uuid()
      .notNull()
      .references(() => pools.id),
    tipo: text().$type<TipoAgendamento>().notNull(),
    cron: text().notNull().default(''),
    intervaloMin: integer().notNull().default(0),
    inicioLocal: text().notNull().default(''),
    fuso: text().notNull(),
    parametros: jsonb().$type<Parametros>().notNull().default({}),
    prioridade: text().$type<'normal' | 'alta'>().notNull().default('normal'),
    sobreposicao: text()
      .$type<'ignorar_nova' | 'enfileirar' | 'cancelar_anterior' | 'simultanea'>()
      .notNull(),
    politicaPerdidas: text().$type<'so_ultima' | 'executar_todas' | 'ignorar'>().notNull(),
    toleranciaMin: integer().notNull().default(60),
    calendarioId: uuid().references(() => calendarios.id),
    acaoDiaBloqueado: text().$type<'pular' | 'adiar'>().notNull().default('pular'),
    pularVespera: boolean().notNull().default(false),
    ativo: boolean().notNull().default(true),
    /** Início da contagem dos intervalos; não muda quando só o nome ou o pool muda. */
    ancora: instante().notNull(),
    proximaEm: instante(),
    arquivadoEm: instante(),
  },
  (t) => [
    index()
      .on(t.proximaEm)
      .where(sql`${t.ativo} and ${t.arquivadoEm} is null`),
    index().on(t.automacaoId),
  ],
)

export const diasPulados = pgTable(
  'dias_pulados',
  {
    agendamentoId: uuid()
      .notNull()
      .references(() => agendamentos.id, { onDelete: 'cascade' }),
    dia: date({ mode: 'string' }).notNull(),
    motivo: text().notNull().default(''),
    criadoPor: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.agendamentoId, t.dia] })],
)

export type EstadoDb = EstadoExecucao

export const execucoes = pgTable(
  'execucoes',
  {
    id: id(),
    automacaoId: uuid()
      .notNull()
      .references(() => automacoes.id),
    agendamentoId: uuid()
      .notNull()
      .references(() => agendamentos.id),
    poolId: uuid()
      .notNull()
      .references(() => pools.id),
    workerId: uuid().references(() => workers.id),
    origem: text().$type<'agendada' | 'manual'>().notNull(),
    estado: text().$type<EstadoDb>().notNull(),
    motivo: text(),
    prioridade: integer().notNull().default(0),
    previstoPara: instante().notNull(),
    /** A partir de quando pode ser entregue a uma VM (adiamento e espera de retentativa). */
    disponivelEm: instante().notNull(),
    /** Quando entrou na fila; nas registradas com antecedência, é atualizado na hora de rodar. */
    criadaEm: criadoEm(),
    iniciadaEm: instante(),
    encerradaEm: instante(),
    demorandoDesde: instante(),
    tentativaAtual: integer().notNull().default(0),
    parametros: jsonb().$type<Parametros>().notNull(),
    // Copiados do cadastro na criação: editar o cadastro não muda o histórico
    tempoLimiteMin: integer().notNull(),
    retentativas: integer().notNull(),
    esperaRetentativaS: integer().notNull(),
    tempoManualMin: doublePrecision().notNull(),
    fase: text(),
    progresso: integer(),
    itens: integer(),
    criadaPor: text(),
    /** Horário original de uma execução adiada para o próximo dia útil. */
    adiadaDe: instante(),
  },
  (t) => [
    uniqueIndex()
      .on(t.agendamentoId, t.previstoPara)
      .where(sql`${t.origem} = 'agendada'`),
    index().on(t.estado, t.disponivelEm),
    index().on(t.automacaoId, t.previstoPara),
    index().on(t.previstoPara),
  ],
)

export const tentativas = pgTable(
  'tentativas',
  {
    id: id(),
    execucaoId: uuid()
      .notNull()
      .references(() => execucoes.id, { onDelete: 'cascade' }),
    workerId: uuid()
      .notNull()
      .references(() => workers.id),
    numero: integer().notNull(),
    ofertadaEm: criadoEm(),
    /** Depois disto o processo pode estar rodando: nunca é repassada sozinha a outra VM. */
    autorizadaEm: instante(),
    iniciadaEm: instante(),
    encerradaEm: instante(),
    pid: integer(),
    codigoSaida: integer(),
    resultado: text().$type<Resultado>(),
    erro: text(),
    /** Versão do código que rodou, informada pela VM depois de baixar. */
    commit: text(),
  },
  (t) => [
    uniqueIndex().on(t.execucaoId, t.numero),
    index()
      .on(t.workerId)
      .where(sql`${t.encerradaEm} is null`),
  ],
)

export const logs = pgTable(
  'logs',
  {
    tentativaId: uuid()
      .notNull()
      .references(() => tentativas.id, { onDelete: 'cascade' }),
    sequencia: integer().notNull(),
    em: instante().notNull(),
    nivel: text().$type<'info' | 'erro' | 'sistema'>().notNull(),
    texto: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.tentativaId, t.sequencia] }), index().on(t.em)],
)

export const transicoes = pgTable(
  'transicoes',
  {
    id: bigserial({ mode: 'number' }).primaryKey(),
    execucaoId: uuid()
      .notNull()
      .references(() => execucoes.id, { onDelete: 'cascade' }),
    de: text().$type<EstadoDb>(),
    para: text().$type<EstadoDb>().notNull(),
    motivo: text(),
    autor: text().notNull(),
    em: criadoEm(),
  },
  (t) => [index().on(t.execucaoId)],
)

/** Totais por dia que sobrevivem à limpeza das execuções antigas. */
export const resumos = pgTable(
  'resumos',
  {
    agendamentoId: uuid()
      .notNull()
      .references(() => agendamentos.id, { onDelete: 'cascade' }),
    dia: date({ mode: 'string' }).notNull(),
    concluidas: integer().notNull().default(0),
    falhas: integer().notNull().default(0),
    duracaoS: doublePrecision().notNull().default(0),
    economiaS: doublePrecision().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.agendamentoId, t.dia] })],
)

export const variaveis = pgTable('variaveis', {
  id: id(),
  nome: text().notNull().unique(),
  valor: text().notNull(),
})

export const segredos = pgTable('segredos', {
  id: id(),
  nome: text().notNull().unique(),
  cifrado: text().notNull(),
  atualizadoEm: criadoEm(),
})

export const automacoesSegredos = pgTable(
  'automacoes_segredos',
  {
    automacaoId: uuid()
      .notNull()
      .references(() => automacoes.id, { onDelete: 'cascade' }),
    segredoId: uuid()
      .notNull()
      .references(() => segredos.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.automacaoId, t.segredoId] })],
)

export const eventos = pgTable(
  'eventos',
  {
    id: id(),
    tipo: text().$type<TipoEvento>().notNull(),
    titulo: text().notNull(),
    execucaoId: uuid().references(() => execucoes.id, { onDelete: 'cascade' }),
    em: criadoEm(),
  },
  (t) => [index().on(t.em)],
)

export const alertas = pgTable('alertas', {
  id: id(),
  nome: text().notNull().unique(),
  urlCifrada: text().notNull(),
  eventos: text().array().$type<TipoEvento[]>().notNull(),
  ativo: boolean().notNull().default(true),
})

export const entregas = pgTable(
  'entregas',
  {
    id: id(),
    alertaId: uuid()
      .notNull()
      .references(() => alertas.id, { onDelete: 'cascade' }),
    eventoId: uuid()
      .notNull()
      .references(() => eventos.id, { onDelete: 'cascade' }),
    tentativas: integer().notNull().default(0),
    /** Nulo quando já foi entregue ou quando desistiu. */
    proximaEm: instante().defaultNow(),
    erro: text(),
    em: criadoEm(),
  },
  (t) => [index().on(t.proximaEm)],
)

export const sessoes = pgTable(
  'sessoes',
  {
    tokenHash: text().primaryKey(),
    usuarioId: uuid().notNull(),
    nome: text().notNull(),
    email: text().notNull(),
    expiraEm: instante().notNull(),
  },
  (t) => [index().on(t.usuarioId)],
)

/** Quem fez o quê nas ações sensíveis (sem cargos, todos podem tudo; o registro mostra o autor). */
export const auditoria = pgTable('auditoria', {
  id: bigserial({ mode: 'number' }).primaryKey(),
  autor: text().notNull(),
  acao: text().notNull(),
  alvo: text().notNull(),
  em: criadoEm(),
})
