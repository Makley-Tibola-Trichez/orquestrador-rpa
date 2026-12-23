import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common'
import { ESTADOS_FINAIS, OFFLINE_MS } from '@repo/models'
import { decifrar } from '@repo/servidor'
import { and, eq, inArray, isNotNull, isNull, lt, lte, sql } from 'drizzle-orm'
import { db } from '../db/banco'
import { alertas, entregas, eventos, execucoes, sessoes, tentativas, workers } from '../db/schema'
import { env } from '../env'
import { AgendaService } from '../execucoes/agenda.service'
import { DespachoService } from '../execucoes/despacho.service'
import { NucleoService } from '../execucoes/nucleo.service'

const SEM_CONTATO_MS = 30 * 60_000
const FILA_MAXIMA_MS = 12 * 60 * 60_000
const MAX_ENVIOS = 8

/** Relógio do sistema: agenda, prazos, presença, alertas e limpeza. */
@Injectable()
export class RotinasService implements OnApplicationShutdown {
  private readonly log = new Logger('Rotinas')
  private readonly relogios: NodeJS.Timeout[] = []
  private readonly inicio = Date.now()

  constructor(
    @Inject(AgendaService) private readonly agenda: AgendaService,
    @Inject(DespachoService) private readonly despacho: DespachoService,
    @Inject(NucleoService) private readonly nucleo: NucleoService,
  ) {}

  iniciar() {
    this.repetir(1000, async () => {
      await this.agenda.gerar()
      await this.despacho.despachar()
    })
    this.repetir(5000, async () => {
      await this.despacho.vencerOfertas()
      await this.conferirPresenca()
      await this.enviarAlertas()
    })
    this.repetir(15_000, async () => {
      await this.vencerFila()
      await this.vencerSemContato()
      await this.marcarDemoradas()
    })
    this.repetir(60 * 60_000, () => this.limpar())
  }

  onApplicationShutdown() {
    for (const relogio of this.relogios) clearInterval(relogio)
  }

  /** Uma rodada lenta não encavala com a próxima. */
  private repetir(ms: number, tarefa: () => Promise<void>) {
    let ocupada = false
    this.relogios.push(
      setInterval(() => {
        if (ocupada) return
        ocupada = true
        tarefa()
          .catch((erro: unknown) => this.log.error(erro))
          .finally(() => {
            ocupada = false
          })
      }, ms),
    )
  }

  private async conferirPresenca() {
    const limite = new Date(Date.now() - OFFLINE_MS)
    // Logo depois de o servidor subir, as VMs ainda estão reconectando
    if (Date.now() - this.inicio < OFFLINE_MS) return
    await this.nucleo.transacao(async (ctx) => {
      const sumidas = await ctx.tx
        .update(workers)
        .set({ offlineAvisado: true })
        .where(
          and(eq(workers.ativo, true), eq(workers.offlineAvisado, false), lt(workers.ultimoSinalEm, limite)),
        )
        .returning()
      for (const vm of sumidas) {
        await this.nucleo.registrarEvento(ctx, 'vm_offline', `${vm.nome} ficou offline`)
        ctx.avisar({ recurso: 'workers', id: vm.id })
      }
    })
  }

  /** Espera demais: sem VM apta vale a tolerância do agendamento; por vaga, 12 horas. */
  private async vencerFila() {
    const { rows } = await db.execute<{ id: string }>(sql`
      select e.id from execucoes e join agendamentos g on g.id = e.agendamento_id
      where (e.estado = 'atrasada' and e.origem = 'agendada'
          and e.disponivel_em < now() - g.tolerancia_min * interval '1 minute'
          and e.criada_em < now() - g.tolerancia_min * interval '1 minute')
        or (e.estado in ('atrasada', 'na_fila')
          and e.disponivel_em < now() - ${FILA_MAXIMA_MS / 1000} * interval '1 second')`)
    for (const { id } of rows)
      await this.nucleo.transacao(async (ctx) => {
        const execucao = await this.nucleo.travar(ctx, id)
        if (execucao.estado !== 'atrasada' && execucao.estado !== 'na_fila') return
        await this.nucleo.mudarEstado(
          ctx,
          execucao,
          'ignorada',
          `Esperou demais: ${execucao.motivo ?? 'sem vaga'}`,
          'sistema',
        )
      })
  }

  private async vencerSemContato() {
    // O prazo conta também a partir da subida do servidor, para não punir a queda dele
    if (Date.now() - this.inicio < SEM_CONTATO_MS) return
    const presas = await db
      .select({ id: tentativas.id, autorizadaEm: tentativas.autorizadaEm })
      .from(tentativas)
      .innerJoin(workers, eq(workers.id, tentativas.workerId))
      .where(
        and(
          isNull(tentativas.encerradaEm),
          isNotNull(tentativas.autorizadaEm),
          lt(workers.ultimoSinalEm, new Date(Date.now() - SEM_CONTATO_MS)),
        ),
      )
    for (const { id } of presas)
      await this.nucleo.transacao((ctx) =>
        this.nucleo.encerrarTentativa(ctx, id, {
          resultado: 'interrompida',
          codigoSaida: null,
          em: Date.now(),
          erro: 'A VM ficou 30 minutos sem contato',
        }),
      )
  }

  /** Passou de uma vez e meia a mediana do agendamento, com pelo menos 5 execuções de referência. */
  private async marcarDemoradas() {
    const { rows } = await db.execute<{ id: string; nome: string }>(sql`
      select e.id, g.nome from execucoes e join agendamentos g on g.id = e.agendamento_id
      cross join lateral (
        select count(*) as total,
          percentile_cont(0.5) within group (order by extract(epoch from t.encerrada_em - t.iniciada_em)) as mediana
        from tentativas t join execucoes x on x.id = t.execucao_id
        where x.agendamento_id = g.id and t.resultado = 'concluida') m
      join tentativas atual on atual.execucao_id = e.id and atual.encerrada_em is null
      where e.estado = 'em_execucao' and e.demorando_desde is null and m.total >= 5
        and extract(epoch from now() - atual.iniciada_em) > greatest(60, m.mediana * 1.5)`)
    for (const { id, nome } of rows)
      await this.nucleo.transacao(async (ctx) => {
        await ctx.tx.update(execucoes).set({ demorandoDesde: new Date() }).where(eq(execucoes.id, id))
        await this.nucleo.registrarEvento(
          ctx,
          'execucao_demorando',
          `${nome} está demorando mais que o normal`,
          id,
        )
        ctx.avisar({ recurso: 'execucoes', id })
      })
  }

  private async enviarAlertas() {
    const pendentes = await db
      .select({
        entrega: entregas,
        url: alertas.urlCifrada,
        titulo: eventos.titulo,
        execucaoId: eventos.execucaoId,
      })
      .from(entregas)
      .innerJoin(alertas, eq(alertas.id, entregas.alertaId))
      .innerJoin(eventos, eq(eventos.id, entregas.eventoId))
      .where(lte(entregas.proximaEm, new Date()))
      .limit(20)
    await Promise.all(
      pendentes.map(async ({ entrega, url, titulo, execucaoId }) => {
        const erro = await this.enviar(decifrar(url, env.CHAVE_CIFRA), titulo, execucaoId)
        const envios = entrega.tentativas + 1
        const repetir = erro !== null && envios < MAX_ENVIOS
        const proximaEm = repetir ? new Date(Date.now() + 15_000 * 2 ** envios) : null
        await db
          .update(entregas)
          .set({ tentativas: envios, erro, proximaEm })
          .where(eq(entregas.id, entrega.id))
      }),
    )
  }

  private async enviar(url: string, titulo: string, execucaoId: string | null) {
    try {
      const link = execucaoId ? `\n${env.WEB_URL}/execucoes/${execucaoId}` : ''
      const resposta = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: `${titulo}${link}` }),
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      })
      await resposta.body?.cancel()
      return resposta.ok ? null : `O destino respondeu ${resposta.status}`
    } catch {
      return 'Não foi possível conectar ao destino'
    }
  }

  /** Logs e eventos por 30 dias, execuções por 180. Execução em andamento nunca é apagada. */
  private async limpar() {
    await db.execute(sql`delete from logs l using tentativas t
      where t.id = l.tentativa_id and t.encerrada_em < now() - interval '30 days'`)
    await db.delete(eventos).where(lt(eventos.em, sql`now() - interval '30 days'`))
    await db.delete(sessoes).where(lt(sessoes.expiraEm, new Date()))
    await db
      .delete(execucoes)
      .where(
        and(
          lt(execucoes.encerradaEm, sql`now() - interval '180 days'`),
          inArray(execucoes.estado, [...ESTADOS_FINAIS]),
        ),
      )
  }
}
