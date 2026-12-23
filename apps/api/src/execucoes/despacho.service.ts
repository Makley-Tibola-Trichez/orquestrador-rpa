import { Inject, Injectable, Logger } from '@nestjs/common'
import type { Ordem } from '@repo/models'
import { decifrar } from '@repo/servidor'
import { and, asc, desc, eq, inArray, isNull, lte, sql } from 'drizzle-orm'
import { db } from '../db/banco'
import {
  automacoes,
  automacoesSegredos,
  execucoes,
  pools,
  segredos,
  tentativas,
  variaveis,
  workers,
} from '../db/schema'
import { env } from '../env'
import { ConexoesService } from '../workers/conexoes.service'
import { NucleoService } from './nucleo.service'

const LOTE = 500
const somar = (mapa: Map<string, number>, chave: string) => mapa.set(chave, (mapa.get(chave) ?? 0) + 1)

/** Entrega as execuções da fila às VMs, respeitando os limites. */
@Injectable()
export class DespachoService {
  private readonly log = new Logger('Despacho')
  private rodando = false
  private pedido = false

  constructor(
    @Inject(NucleoService) private readonly nucleo: NucleoService,
    @Inject(ConexoesService) private readonly conexoes: ConexoesService,
  ) {}

  /** Uma rodada por vez; pedidos durante a rodada viram uma única repetição. */
  async despachar() {
    this.pedido = true
    if (this.rodando) return
    this.rodando = true
    try {
      while (this.pedido) {
        this.pedido = false
        await this.rodada()
      }
    } catch (erro) {
      this.log.error(erro)
    } finally {
      this.rodando = false
    }
  }

  private async rodada() {
    const fila = await db
      .select({ execucao: execucoes, automacao: automacoes, pool: pools })
      .from(execucoes)
      .innerJoin(automacoes, eq(automacoes.id, execucoes.automacaoId))
      .innerJoin(pools, eq(pools.id, execucoes.poolId))
      .where(
        and(
          inArray(execucoes.estado, ['agendada', 'na_fila', 'atrasada', 'aguardando_retentativa']),
          lte(execucoes.disponivelEm, new Date()),
        ),
      )
      .orderBy(desc(execucoes.prioridade), asc(execucoes.previstoPara), asc(execucoes.criadaEm))
      .limit(LOTE)
    if (fila.length === 0) return

    const prontas = new Map(this.conexoes.prontas())
    const vms = (await db.select().from(workers).where(eq(workers.ativo, true))).filter((vm) =>
      prontas.has(vm.id),
    )
    const abertas = await db
      .select({
        id: tentativas.id,
        workerId: tentativas.workerId,
        automacaoId: execucoes.automacaoId,
        agendamentoId: execucoes.agendamentoId,
      })
      .from(tentativas)
      .innerJoin(execucoes, eq(execucoes.id, tentativas.execucaoId))
      .where(isNull(tentativas.encerradaEm))
    const porAutomacao = new Map<string, number>()
    const porAgendamento = new Map<string, number>()
    const porVm = new Map<string, number>()
    for (const t of abertas) {
      somar(porAutomacao, t.automacaoId)
      somar(porAgendamento, t.agendamentoId)
      somar(porVm, t.workerId)
    }
    // Processo que continua vivo numa execução já dada como interrompida também ocupa a vaga
    const conhecidas = new Set(abertas.map((t) => t.id))
    for (const [vmId, conexao] of prontas)
      for (const id of conexao.vivas) if (!conhecidas.has(id)) somar(porVm, vmId)

    for (const { execucao, automacao, pool } of fila) {
      const aptas = vms.filter(
        (vm) =>
          vm.poolId === pool.id &&
          !vm.pausado &&
          vm.instalacoes.some((i) => i.chave === automacao.chave && i.manifesto),
      )
      if (aptas.length === 0 || pool.pausado) {
        const motivo = pool.pausado ? 'O pool está pausado' : 'Nenhuma VM online do pool tem esta automação'
        await this.esperar(execucao.id, 'atrasada', motivo)
        continue
      }
      const livre = aptas
        .filter((vm) => (porVm.get(vm.id) ?? 0) < pool.limitePorVm)
        .toSorted((a, b) => (porVm.get(a.id) ?? 0) - (porVm.get(b.id) ?? 0))[0]
      const automacaoCheia = (porAutomacao.get(automacao.id) ?? 0) >= automacao.limite
      const anteriorAberta = (porAgendamento.get(execucao.agendamentoId) ?? 0) > 0
      if (!livre || automacaoCheia || anteriorAberta) {
        let motivo = 'Aguardando vaga no pool'
        if (anteriorAberta) motivo = 'Aguardando a execução anterior deste agendamento'
        else if (automacaoCheia) motivo = 'Limite de execuções simultâneas da automação'
        await this.esperar(execucao.id, 'na_fila', motivo)
        continue
      }
      if (await this.ofertar(execucao.id, livre.id)) {
        somar(porVm, livre.id)
        somar(porAutomacao, automacao.id)
        somar(porAgendamento, execucao.agendamentoId)
      }
    }
  }

  private async esperar(id: string, estado: 'na_fila' | 'atrasada', motivo: string) {
    await this.nucleo.transacao(async (ctx) => {
      const execucao = await this.nucleo.travar(ctx, id)
      if (!['agendada', 'na_fila', 'atrasada', 'aguardando_retentativa'].includes(execucao.estado)) return
      if (execucao.estado !== estado) await this.nucleo.mudarEstado(ctx, execucao, estado, motivo, 'sistema')
      else if (execucao.motivo !== motivo) {
        await ctx.tx.update(execucoes).set({ motivo }).where(eq(execucoes.id, id))
        ctx.avisar({ recurso: 'execucoes', id })
      }
    })
  }

  private ofertar(id: string, workerId: string) {
    return this.nucleo.transacao(async (ctx) => {
      const execucao = await this.nucleo.travar(ctx, id)
      if (!['agendada', 'na_fila', 'atrasada', 'aguardando_retentativa'].includes(execucao.estado))
        return false
      const [tentativa] = await ctx.tx
        .insert(tentativas)
        .values({ execucaoId: id, workerId, numero: execucao.tentativaAtual + 1 })
        .returning()
      if (!tentativa) return false
      await this.nucleo.mudarEstado(ctx, execucao, 'pendente', null, 'sistema', { workerId })
      ctx.depois(() => this.conexoes.enviar(workerId, { tipo: 'oferta', tentativaId: tentativa.id }))
      return true
    })
  }

  /** A VM aceitou a oferta: marca como autorizada e só então envia parâmetros e segredos. */
  async autorizar(workerId: string, tentativaId: string) {
    await this.nucleo.transacao(async (ctx) => {
      const [tentativa] = await ctx.tx
        .update(tentativas)
        .set({ autorizadaEm: new Date() })
        .where(
          and(
            eq(tentativas.id, tentativaId),
            eq(tentativas.workerId, workerId),
            isNull(tentativas.autorizadaEm),
          ),
        )
        .returning()
      if (!tentativa) return
      const execucao = await this.nucleo.travar(ctx, tentativa.execucaoId)
      if (execucao.estado !== 'pendente') return
      await ctx.tx
        .update(execucoes)
        .set({ tentativaAtual: tentativa.numero, progresso: null, fase: null, itens: null })
        .where(eq(execucoes.id, execucao.id))
      const [automacao] = await ctx.tx
        .select()
        .from(automacoes)
        .where(eq(automacoes.id, execucao.automacaoId))
      if (!automacao) return
      const vinculados = await ctx.tx
        .select({ nome: segredos.nome, cifrado: segredos.cifrado })
        .from(automacoesSegredos)
        .innerJoin(segredos, eq(segredos.id, automacoesSegredos.segredoId))
        .where(eq(automacoesSegredos.automacaoId, automacao.id))
      const ordem: Ordem = {
        tentativaId,
        execucaoId: execucao.id,
        numero: tentativa.numero,
        chave: automacao.chave,
        tempoLimiteS: execucao.tempoLimiteMin * 60,
        parametros: execucao.parametros,
        variaveis: Object.fromEntries((await ctx.tx.select().from(variaveis)).map((v) => [v.nome, v.valor])),
        segredos: Object.fromEntries(vinculados.map((s) => [s.nome, decifrar(s.cifrado, env.CHAVE_CIFRA)])),
      }
      ctx.depois(() => {
        this.conexoes.obter(workerId)?.vivas.add(tentativaId)
        this.conexoes.enviar(workerId, { tipo: 'iniciar', ordem })
      })
    })
  }

  /** Ofertas sem resposta voltam para a fila; ordens autorizadas que não iniciaram viram interrompidas. */
  async vencerOfertas() {
    const vencidas = await db
      .select({ id: tentativas.id, execucaoId: tentativas.execucaoId, workerId: tentativas.workerId })
      .from(tentativas)
      .where(
        and(
          isNull(tentativas.encerradaEm),
          isNull(tentativas.autorizadaEm),
          lte(tentativas.ofertadaEm, sql`now() - interval '30 seconds'`),
        ),
      )
    for (const oferta of vencidas)
      await this.nucleo.transacao(async (ctx) => {
        const execucao = await this.nucleo.travar(ctx, oferta.execucaoId)
        const [atual] = await this.nucleo.tentativaAberta(ctx, oferta.execucaoId)
        if (atual?.id !== oferta.id || atual.autorizadaEm) return
        await this.nucleo.devolver(ctx, execucao, oferta.id, 'A VM não respondeu à oferta')
      })
  }
}
