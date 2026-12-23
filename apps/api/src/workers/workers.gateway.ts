import { Inject, Injectable, Logger } from '@nestjs/common'
import {
  type Instalacao,
  type LinhaWorker,
  type MensagemDoWorker,
  mensagemDoWorkerSchema,
} from '@repo/models'
import { and, eq, inArray, isNull, max } from 'drizzle-orm'
import type { WebSocket } from 'ws'
import { db } from '../db/banco'
import { execucoes, logs, tentativas, workers } from '../db/schema'
import { DespachoService } from '../execucoes/despacho.service'
import { NucleoService } from '../execucoes/nucleo.service'
import { AvisosService } from '../operacao/avisos.service'
import { ConexoesService } from './conexoes.service'

type LinhaVm = typeof workers.$inferSelect
type Conexao = ReturnType<ConexoesService['abrir']>

/** Conversa com o programa instalado em cada VM. */
@Injectable()
export class WorkersGateway {
  private readonly log = new Logger('Workers')

  constructor(
    @Inject(ConexoesService) private readonly conexoes: ConexoesService,
    @Inject(NucleoService) private readonly nucleo: NucleoService,
    @Inject(DespachoService) private readonly despacho: DespachoService,
    @Inject(AvisosService) private readonly avisos: AvisosService,
  ) {}

  conectar(socket: WebSocket, vm: LinhaVm) {
    const conexao = this.conexoes.abrir(vm.id, socket)
    this.log.log(`${vm.nome} conectou`)
    // As mensagens são tratadas em ordem, uma de cada vez
    let fila = Promise.resolve()
    socket.on('message', (dados) => {
      fila = fila
        .then(() => this.receber(vm, conexao, String(dados)))
        .catch((erro: unknown) => {
          this.log.error(`${vm.nome}: ${erro instanceof Error ? erro.stack : String(erro)}`)
          // A VM reconecta e reenvia o que não foi confirmado
          socket.close(1011, 'erro ao processar')
        })
    })
    socket.on('error', () => socket.terminate())
    socket.on('close', () => {
      if (!this.conexoes.fechar(vm.id, socket)) return
      this.log.warn(`${vm.nome} desconectou`)
      this.avisos.avisar({ recurso: 'workers', id: vm.id })
    })
  }

  private async receber(vm: LinhaVm, conexao: Conexao, texto: string) {
    if (this.conexoes.obter(vm.id) !== conexao) return
    const leitura = mensagemDoWorkerSchema.safeParse(JSON.parse(texto))
    if (!leitura.success) {
      this.log.warn(`${vm.nome}: mensagem inválida (${leitura.error.issues[0]?.path.join('.')})`)
      return
    }
    await this.tratar(vm, conexao, leitura.data)
  }

  private async tratar(vm: LinhaVm, conexao: Conexao, m: MensagemDoWorker) {
    switch (m.tipo) {
      case 'sinal':
        await db.update(workers).set({ ultimoSinalEm: new Date() }).where(eq(workers.id, vm.id))
        return
      case 'ola':
        await this.apresentar(vm, conexao, m)
        return
      case 'instalacoes':
        await this.gravarInstalacoes(vm.id, m.instalacoes)
        return
      case 'aceitar':
        await this.despacho.autorizar(vm.id, m.tentativaId)
        return
      case 'iniciada':
        await this.iniciada(vm.id, m.tentativaId, m.pid, new Date(m.em))
        return
      case 'logs':
        await this.gravarLogs(vm.id, m.tentativaId, m.linhas)
        return
      case 'encerrada':
        if (await this.pertence(vm.id, m.tentativaId))
          await this.nucleo.transacao((ctx) =>
            this.nucleo.encerrarTentativa(ctx, m.tentativaId, m.encerramento),
          )
        conexao.vivas.delete(m.tentativaId)
        this.conexoes.enviar(vm.id, { tipo: 'encerrada_ok', tentativaId: m.tentativaId })
        void this.despacho.despachar()
    }
  }

  private async gravarInstalacoes(workerId: string, instalacoes: Instalacao[]) {
    await db.update(workers).set({ instalacoes, ultimoSinalEm: new Date() }).where(eq(workers.id, workerId))
    this.avisos.avisar({ recurso: 'workers', id: workerId })
    void this.despacho.despachar()
  }

  /** Reconcilia o que o servidor acha que está rodando com o que a VM diz ter em mãos. */
  private async apresentar(vm: LinhaVm, conexao: Conexao, ola: Extract<MensagemDoWorker, { tipo: 'ola' }>) {
    const informadas = new Set(ola.tentativas)
    const abertas = await db
      .select({ tentativa: tentativas, estado: execucoes.estado })
      .from(tentativas)
      .innerJoin(execucoes, eq(execucoes.id, tentativas.execucaoId))
      .where(and(eq(tentativas.workerId, vm.id), isNull(tentativas.encerradaEm)))
    for (const { tentativa } of abertas) {
      if (informadas.has(tentativa.id)) continue
      await this.nucleo.transacao(async (ctx) => {
        // Sem registro em disco na VM, o processo nunca começou: é seguro repassar
        if (!tentativa.iniciadaEm) {
          const execucao = await this.nucleo.travar(ctx, tentativa.execucaoId)
          await this.nucleo.devolver(ctx, execucao, tentativa.id, 'A ordem não chegou à VM')
          return
        }
        await this.nucleo.encerrarTentativa(ctx, tentativa.id, {
          resultado: 'interrompida',
          codigoSaida: null,
          em: Date.now(),
          erro: 'A VM reconectou sem esta execução',
        })
      })
    }
    const ids = [...informadas]
    const gravadas = ids.length
      ? await db
          .select({ id: logs.tentativaId, ate: max(logs.sequencia) })
          .from(logs)
          .where(inArray(logs.tentativaId, ids))
          .groupBy(logs.tentativaId)
      : []
    const sequencias = Object.fromEntries(ids.map((id) => [id, gravadas.find((g) => g.id === id)?.ate ?? -1]))
    await this.nucleo.transacao(async (ctx) => {
      const [antes] = await ctx.tx.select().from(workers).where(eq(workers.id, vm.id)).for('update')
      await ctx.tx
        .update(workers)
        .set({
          versao: ola.versao,
          maquina: ola.maquina,
          instalacoes: ola.instalacoes,
          ultimoSinalEm: new Date(),
          offlineAvisado: false,
        })
        .where(eq(workers.id, vm.id))
      if (antes?.offlineAvisado && antes.ultimoSinalEm)
        await this.nucleo.registrarEvento(ctx, 'vm_online', `${vm.nome} voltou a ficar online`)
      ctx.avisar({ recurso: 'workers', id: vm.id })
    })
    for (const id of ids) conexao.vivas.add(id)
    conexao.pronta = true
    this.conexoes.enviar(vm.id, { tipo: 'ola_ok', sequencias })
    // Cancelamento pedido enquanto a VM estava fora
    for (const { tentativa, estado } of abertas)
      if (estado === 'cancelando' && informadas.has(tentativa.id))
        this.conexoes.enviar(vm.id, { tipo: 'cancelar', tentativaId: tentativa.id })
    void this.despacho.despachar()
  }

  private async pertence(workerId: string, tentativaId: string) {
    const [linha] = await db
      .select({ execucaoId: tentativas.execucaoId })
      .from(tentativas)
      .where(and(eq(tentativas.id, tentativaId), eq(tentativas.workerId, workerId)))
    return linha
  }

  private async iniciada(workerId: string, tentativaId: string, pid: number | null, iniciadaEm: Date) {
    const dono = await this.pertence(workerId, tentativaId)
    if (!dono) return
    await this.nucleo.transacao(async (ctx) => {
      const execucao = await this.nucleo.travar(ctx, dono.execucaoId)
      await ctx.tx
        .update(tentativas)
        .set({ pid, iniciadaEm })
        .where(and(eq(tentativas.id, tentativaId), isNull(tentativas.iniciadaEm)))
      if (execucao.estado !== 'pendente') return
      await this.nucleo.mudarEstado(ctx, execucao, 'em_execucao', null, 'vm', {
        iniciadaEm: execucao.iniciadaEm ?? iniciadaEm,
      })
    })
  }

  private async gravarLogs(workerId: string, tentativaId: string, linhas: LinhaWorker[]) {
    const ultima = linhas.at(-1)
    if (!ultima) return
    const dono = await this.pertence(workerId, tentativaId)
    if (dono) {
      await db
        .insert(logs)
        .values(
          linhas.map((l) => ({
            tentativaId,
            sequencia: l.s,
            em: new Date(l.em),
            nivel: l.n,
            texto: l.t.replaceAll('\0', ''),
          })),
        )
        .onConflictDoNothing()
      await this.aplicarSinais(dono.execucaoId, linhas)
      this.avisos.avisar({ recurso: 'logs', id: tentativaId })
    }
    this.conexoes.enviar(workerId, { tipo: 'logs_ok', tentativaId, ate: ultima.s })
  }

  /** Linhas opcionais que a automação escreve: `@rpa {"tipo":"fase","nome":"login"}`. */
  private async aplicarSinais(execucaoId: string, linhas: LinhaWorker[]) {
    const mudanca: { fase?: string; progresso?: number; itens?: number } = {}
    for (const { t } of linhas) {
      if (!t.startsWith('@rpa ')) continue
      try {
        const sinal = JSON.parse(t.slice(5)) as Record<string, unknown>
        if (sinal.tipo === 'fase') mudanca.fase = String(sinal.nome).slice(0, 200)
        const valor = Math.round(Number(sinal.valor ?? sinal.quantidade))
        if (!Number.isSafeInteger(valor) || valor < 0) continue
        if (sinal.tipo === 'progresso') mudanca.progresso = Math.min(100, valor)
        if (sinal.tipo === 'itens') mudanca.itens = Math.min(2_000_000_000, valor)
      } catch {
        // Linha fora do formato continua valendo como log comum
      }
    }
    if (Object.keys(mudanca).length === 0) return
    await db.update(execucoes).set(mudanca).where(eq(execucoes.id, execucaoId))
    this.avisos.avisar({ recurso: 'execucoes', id: execucaoId })
  }
}
