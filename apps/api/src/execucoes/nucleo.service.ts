import { Inject, Injectable } from '@nestjs/common'
import {
  type AvisoPainel,
  ehFinal,
  type Encerramento,
  type EstadoExecucao,
  type Parametros,
  type TipoEvento,
} from '@repo/models'
import { ErroApi, naoEncontrado } from '@repo/servidor'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { db, type Tx } from '../db/banco'
import {
  agendamentos,
  alertas,
  automacoes,
  entregas,
  eventos,
  execucoes,
  processos,
  resumos,
  tentativas,
  transicoes,
  workers,
} from '../db/schema'
import { paraLocal } from '../dominio/tempo'
import { AvisosService } from '../operacao/avisos.service'
import { ConexoesService } from '../workers/conexoes.service'

export type LinhaExecucao = typeof execucoes.$inferSelect
export type LinhaAgendamento = typeof agendamentos.$inferSelect
export interface Contexto {
  tx: Tx
  avisar: (aviso: AvisoPainel) => void
  /** Efeito fora do banco, executado só se a transação for confirmada. */
  depois: (efeito: () => void) => void
}

const AGUARDANDO: EstadoExecucao[] = ['agendada', 'na_fila', 'atrasada', 'aguardando_retentativa']
const NA_VM: EstadoExecucao[] = ['pendente', 'em_execucao', 'cancelando']
const CODIGO_AMBIENTE = 78

interface NovaExecucao {
  origem: 'agendada' | 'manual'
  previstoPara: Date
  disponivelEm?: Date
  parametros?: Parametros
  criadaPor?: string
  /** Registra uma execução que não vai rodar (feriado, perdida, sobreposição). */
  ignorar?: string
}

/** Única porta de escrita do estado das execuções. */
@Injectable()
export class NucleoService {
  constructor(
    @Inject(AvisosService) private readonly avisos: AvisosService,
    @Inject(ConexoesService) private readonly conexoes: ConexoesService,
  ) {}

  async transacao<T>(operacao: (ctx: Contexto) => Promise<T>) {
    const efeitos: Array<() => void> = []
    const avisos = new Map<string, AvisoPainel>()
    const resultado = await db.transaction((tx) =>
      operacao({
        tx,
        avisar: (aviso) => avisos.set(`${aviso.recurso}:${aviso.id ?? ''}`, aviso),
        depois: (efeito) => efeitos.push(efeito),
      }),
    )
    for (const efeito of efeitos) efeito()
    for (const aviso of avisos.values()) this.avisos.avisar(aviso)
    return resultado
  }

  async travar({ tx }: Contexto, id: string) {
    const [execucao] = await tx.select().from(execucoes).where(eq(execucoes.id, id)).for('update')
    if (!execucao) throw naoEncontrado('Execução')
    return execucao
  }

  async mudarEstado(
    ctx: Contexto,
    execucao: LinhaExecucao,
    para: EstadoExecucao,
    motivo: string | null,
    autor: string,
    extras: Partial<LinhaExecucao> = {},
  ) {
    if (ehFinal(execucao.estado)) throw new ErroApi(409, 'ja_encerrada', 'Esta execução já terminou.')
    const final = ehFinal(para)
    const [nova] = await ctx.tx
      .update(execucoes)
      .set({ estado: para, motivo, ...(final ? { encerradaEm: new Date() } : {}), ...extras })
      .where(eq(execucoes.id, execucao.id))
      .returning()
    if (!nova) throw naoEncontrado('Execução')
    await ctx.tx.insert(transicoes).values({ execucaoId: nova.id, de: execucao.estado, para, motivo, autor })
    ctx.avisar({ recurso: 'execucoes', id: nova.id })
    if (final) await this.aoEncerrar(ctx, nova)
    return nova
  }

  async criar(ctx: Contexto, agendamento: LinhaAgendamento, dados: NovaExecucao) {
    const [base] = await ctx.tx
      .select({ automacao: automacoes, tempoManualMin: processos.tempoManualMin })
      .from(automacoes)
      .innerJoin(processos, eq(processos.id, automacoes.processoId))
      .where(eq(automacoes.id, agendamento.automacaoId))
    if (!base) throw naoEncontrado('Automação')

    let ignorar = dados.ignorar
    if (!ignorar && dados.origem === 'agendada' && !dados.disponivelEm)
      ignorar = await this.resolverSobreposicao(ctx, agendamento)

    const futura = dados.disponivelEm && dados.disponivelEm > new Date()
    const estado: EstadoExecucao = ignorar ? 'ignorada' : futura ? 'agendada' : 'na_fila'
    const [execucao] = await ctx.tx
      .insert(execucoes)
      .values({
        automacaoId: agendamento.automacaoId,
        agendamentoId: agendamento.id,
        poolId: agendamento.poolId,
        origem: dados.origem,
        estado,
        motivo: ignorar ?? null,
        prioridade: agendamento.prioridade === 'alta' ? 1 : 0,
        previstoPara: dados.previstoPara,
        disponivelEm: dados.disponivelEm ?? dados.previstoPara,
        encerradaEm: ignorar ? new Date() : null,
        parametros: dados.parametros ?? agendamento.parametros,
        tempoLimiteMin: base.automacao.tempoLimiteMin,
        retentativas: base.automacao.retentativas,
        esperaRetentativaS: base.automacao.esperaRetentativaS,
        tempoManualMin: base.tempoManualMin,
        criadaPor: dados.criadaPor ?? null,
      })
      // Mesmo agendamento e mesma hora: a primeira vale (ex.: adiada que caiu sobre a do dia)
      .onConflictDoNothing()
      .returning()
    if (!execucao) return undefined
    await ctx.tx.insert(transicoes).values({
      execucaoId: execucao.id,
      para: estado,
      motivo: ignorar ?? null,
      autor: dados.criadaPor ?? 'sistema',
    })
    ctx.avisar({ recurso: 'execucoes', id: execucao.id })
    if (ignorar)
      await this.registrarEvento(ctx, 'execucao_ignorada', `${agendamento.nome}: ${ignorar}`, execucao.id)
    return execucao
  }

  private async resolverSobreposicao(ctx: Contexto, agendamento: LinhaAgendamento) {
    if (agendamento.sobreposicao === 'enfileirar') return undefined
    const abertas = await ctx.tx
      .select()
      .from(execucoes)
      .where(
        and(
          eq(execucoes.agendamentoId, agendamento.id),
          inArray(execucoes.estado, [...AGUARDANDO.filter((e) => e !== 'agendada'), ...NA_VM]),
        ),
      )
      .for('update')
    if (abertas.length === 0) return undefined
    if (agendamento.sobreposicao === 'ignorar_nova') return 'A execução anterior ainda não terminou'
    for (const aberta of abertas)
      await this.cancelar(ctx, aberta, 'sistema', 'Substituída por uma nova execução')
    return undefined
  }

  /** Quem ainda não chegou à VM é cancelado na hora; o resto espera a VM confirmar que encerrou. */
  async cancelar(ctx: Contexto, execucao: LinhaExecucao, autor: string, motivo = 'Cancelada pelo usuário') {
    if (execucao.estado === 'cancelando') return execucao
    if (AGUARDANDO.includes(execucao.estado))
      return this.mudarEstado(ctx, execucao, 'cancelada', motivo, autor)
    const [tentativa] = await this.tentativaAberta(ctx, execucao.id)
    if (!tentativa?.autorizadaEm) {
      if (tentativa) await ctx.tx.delete(tentativas).where(eq(tentativas.id, tentativa.id))
      return this.mudarEstado(ctx, execucao, 'cancelada', motivo, autor)
    }
    ctx.depois(() =>
      this.conexoes.enviar(tentativa.workerId, { tipo: 'cancelar', tentativaId: tentativa.id }),
    )
    return this.mudarEstado(ctx, execucao, 'cancelando', motivo, autor)
  }

  tentativaAberta({ tx }: Contexto, execucaoId: string) {
    return tx
      .select()
      .from(tentativas)
      .where(and(eq(tentativas.execucaoId, execucaoId), sql`${tentativas.encerradaEm} is null`))
  }

  /** A VM não confirmou a oferta: nada começou, então pode voltar para a fila. */
  async devolver(ctx: Contexto, execucao: LinhaExecucao, tentativaId: string, motivo: string) {
    await ctx.tx.delete(tentativas).where(eq(tentativas.id, tentativaId))
    if (execucao.estado === 'cancelando')
      return this.mudarEstado(ctx, execucao, 'cancelada', motivo, 'sistema')
    return this.mudarEstado(ctx, execucao, 'na_fila', motivo, 'sistema', { workerId: null })
  }

  async encerrarTentativa(ctx: Contexto, tentativaId: string, fim: Encerramento) {
    const [tentativa] = await ctx.tx.select().from(tentativas).where(eq(tentativas.id, tentativaId))
    if (!tentativa) return
    const execucao = await this.travar(ctx, tentativa.execucaoId)
    // Mensagem repetida depois de uma reconexão: já foi tratada
    if (tentativa.encerradaEm && tentativa.resultado !== 'interrompida') return
    await ctx.tx
      .update(tentativas)
      .set({
        encerradaEm: new Date(fim.em),
        codigoSaida: fim.codigoSaida,
        resultado: fim.resultado,
        erro: fim.erro?.slice(0, 2000) ?? null,
      })
      .where(eq(tentativas.id, tentativaId))

    if (ehFinal(execucao.estado)) {
      const motivo = `Resultado recebido depois do encerramento: ${fim.resultado}`
      await ctx.tx
        .insert(transicoes)
        .values({ execucaoId: execucao.id, de: execucao.estado, para: execucao.estado, motivo, autor: 'vm' })
      ctx.avisar({ recurso: 'execucoes', id: execucao.id })
      return
    }
    if (fim.resultado === 'concluida') {
      await this.mudarEstado(ctx, execucao, 'concluida', null, 'vm')
      return
    }
    if (execucao.estado === 'cancelando') {
      const estado = fim.resultado === 'interrompida' ? 'interrompida' : 'cancelada'
      await this.mudarEstado(ctx, execucao, estado, execucao.motivo, 'vm')
      return
    }
    const motivo = this.motivoDaFalha(fim)
    if (await this.podeRepetir(ctx, execucao, tentativa.workerId, fim)) {
      const disponivelEm = new Date(Date.now() + execucao.esperaRetentativaS * 1000)
      await this.mudarEstado(ctx, execucao, 'aguardando_retentativa', motivo, 'vm', {
        disponivelEm,
        fase: null,
      })
      return
    }
    await this.mudarEstado(ctx, execucao, fim.resultado, motivo, 'vm')
  }

  private motivoDaFalha(fim: Encerramento) {
    if (fim.erro) return fim.erro.slice(0, 500)
    if (fim.resultado === 'tempo_esgotado') return 'Passou do tempo limite'
    if (fim.codigoSaida === CODIGO_AMBIENTE) return 'Falha ao preparar o ambiente (código 78)'
    return fim.codigoSaida === null ? null : `Terminou com o código ${fim.codigoSaida}`
  }

  private async podeRepetir(ctx: Contexto, execucao: LinhaExecucao, workerId: string, fim: Encerramento) {
    // `interrompida` nunca repete sozinha: a automação pode já ter agido em outro sistema
    if (fim.resultado !== 'falhou' && fim.resultado !== 'tempo_esgotado') return false
    if (execucao.tentativaAtual > execucao.retentativas) return false
    const [dados] = await ctx.tx
      .select({ instalacoes: workers.instalacoes, chave: automacoes.chave })
      .from(workers)
      .innerJoin(automacoes, eq(automacoes.id, execucao.automacaoId))
      .where(eq(workers.id, workerId))
    const manifesto = dados?.instalacoes.find((i) => i.chave === dados.chave)?.manifesto
    return !(fim.codigoSaida !== null && manifesto?.codigosSemRetentativa.includes(fim.codigoSaida))
  }

  private async aoEncerrar(ctx: Contexto, execucao: LinhaExecucao) {
    const [agendamento] = await ctx.tx
      .select({ nome: agendamentos.nome, fuso: agendamentos.fuso })
      .from(agendamentos)
      .where(eq(agendamentos.id, execucao.agendamentoId))
    const nome = agendamento?.nome ?? 'Execução'
    const falhou = ['falhou', 'tempo_esgotado', 'interrompida'].includes(execucao.estado)
    if (execucao.estado === 'concluida' || falhou) {
      const ok = execucao.estado === 'concluida'
      const duracaoS = ok ? await this.duracaoDaUltimaTentativa(ctx, execucao.id) : 0
      // Sem itens tratados não houve trabalho poupado
      const economiaS = ok && execucao.itens !== 0 ? execucao.tempoManualMin * 60 : 0
      await ctx.tx
        .insert(resumos)
        .values({
          agendamentoId: execucao.agendamentoId,
          dia: paraLocal(new Date(), agendamento?.fuso ?? 'UTC').dia,
          concluidas: ok ? 1 : 0,
          falhas: ok ? 0 : 1,
          duracaoS,
          economiaS,
        })
        .onConflictDoUpdate({
          target: [resumos.agendamentoId, resumos.dia],
          set: {
            concluidas: sql`${resumos.concluidas} + excluded.concluidas`,
            falhas: sql`${resumos.falhas} + excluded.falhas`,
            duracaoS: sql`${resumos.duracaoS} + excluded.duracao_s`,
            economiaS: sql`${resumos.economiaS} + excluded.economia_s`,
          },
        })
    }
    const motivo = execucao.motivo ? `: ${execucao.motivo}` : ''
    if (execucao.estado === 'interrompida')
      await this.registrarEvento(
        ctx,
        'execucao_interrompida',
        `${nome} foi interrompida${motivo}`,
        execucao.id,
      )
    else if (falhou)
      await this.registrarEvento(ctx, 'execucao_falhou', `${nome} falhou${motivo}`, execucao.id)
    else if (execucao.estado === 'ignorada')
      await this.registrarEvento(ctx, 'execucao_ignorada', `${nome} não rodou${motivo}`, execucao.id)
  }

  private async duracaoDaUltimaTentativa({ tx }: Contexto, execucaoId: string) {
    const [linha] = await tx
      .select({
        s: sql<number>`extract(epoch from ${tentativas.encerradaEm} - ${tentativas.iniciadaEm})::float8`,
      })
      .from(tentativas)
      .where(eq(tentativas.execucaoId, execucaoId))
      .orderBy(sql`${tentativas.numero} desc`)
      .limit(1)
    return Math.max(0, linha?.s ?? 0)
  }

  /** Grava o evento e os avisos a enviar na mesma transação da mudança de estado. */
  async registrarEvento(ctx: Contexto, tipo: TipoEvento, titulo: string, execucaoId: string | null = null) {
    const [evento] = await ctx.tx.insert(eventos).values({ tipo, titulo, execucaoId }).returning()
    if (!evento) return
    const interessados = await ctx.tx
      .select({ id: alertas.id })
      .from(alertas)
      .where(and(eq(alertas.ativo, true), sql`${tipo} = any(${alertas.eventos})`))
    if (interessados.length > 0)
      await ctx.tx.insert(entregas).values(interessados.map((a) => ({ alertaId: a.id, eventoId: evento.id })))
    ctx.avisar({ recurso: 'eventos' })
  }
}
