import { Inject, Injectable } from '@nestjs/common'
import { eq, sql } from 'drizzle-orm'
import { type Conexao, db } from '../db/banco'
import { agendamentos, automacoes, calendarios, diasPulados } from '../db/schema'
import { avaliarDia, type Bloqueios, proximaOcorrencia, separarPerdidas } from '../dominio/agenda'
import { type LinhaAgendamento, NucleoService } from './nucleo.service'

const MAX_VENCIDAS = 20_000
const MAX_REGISTRADAS = 20

/** Transforma agendamentos vencidos em execuções. */
@Injectable()
export class AgendaService {
  constructor(@Inject(NucleoService) private readonly nucleo: NucleoService) {}

  async bloqueios(
    conexao: Conexao,
    a: Pick<LinhaAgendamento, 'id' | 'calendarioId' | 'acaoDiaBloqueado' | 'pularVespera'>,
  ) {
    const [calendario] = a.calendarioId
      ? await conexao.select().from(calendarios).where(eq(calendarios.id, a.calendarioId))
      : []
    const pulados = await conexao.select().from(diasPulados).where(eq(diasPulados.agendamentoId, a.id))
    return {
      calendario: calendario ?? null,
      acao: a.acaoDiaBloqueado,
      pularVespera: a.pularVespera,
      pulados: new Map(pulados.map((p) => [p.dia, p.motivo])),
    } satisfies Bloqueios
  }

  async gerar() {
    const vencidos = await db
      .select({ id: agendamentos.id })
      .from(agendamentos)
      .innerJoin(automacoes, eq(automacoes.id, agendamentos.automacaoId))
      .where(
        sql`${agendamentos.proximaEm} <= now() and ${agendamentos.ativo} and ${agendamentos.arquivadoEm} is null and ${automacoes.ativo}`,
      )
      .limit(200)
    for (const { id } of vencidos) await this.processar(id)
    return vencidos.length
  }

  private async processar(id: string) {
    await this.nucleo.transacao(async (ctx) => {
      const [agendamento] = await ctx.tx
        .select()
        .from(agendamentos)
        .where(eq(agendamentos.id, id))
        .for('update')
      const agora = new Date()
      if (!agendamento?.ativo || !agendamento.proximaEm || agendamento.proximaEm > agora) return
      const vencidas: Date[] = []
      let proxima: Date | null = agendamento.proximaEm
      while (proxima && proxima <= agora && vencidas.length < MAX_VENCIDAS) {
        vencidas.push(proxima)
        proxima = proximaOcorrencia(agendamento, proxima)
      }
      if (proxima && proxima <= agora) proxima = proximaOcorrencia(agendamento, agora)

      const { rodar, descartadas } = separarPerdidas(
        vencidas,
        agora,
        agendamento.politicaPerdidas,
        agendamento.toleranciaMin,
      )
      for (const previstoPara of descartadas.slice(-MAX_REGISTRADAS))
        await this.nucleo.criar(ctx, agendamento, {
          origem: 'agendada',
          previstoPara,
          ignorar: 'Perdida: o servidor estava fora do ar',
        })
      const bloqueios = await this.bloqueios(ctx.tx, agendamento)
      for (const previstoPara of rodar) {
        const avaliacao = avaliarDia(previstoPara, agendamento.fuso, bloqueios)
        if (avaliacao.situacao === 'executa') {
          await this.nucleo.criar(ctx, agendamento, { origem: 'agendada', previstoPara })
          continue
        }
        const adiada = avaliacao.situacao === 'adiada'
        await this.nucleo.criar(ctx, agendamento, {
          origem: 'agendada',
          previstoPara,
          ignorar: adiada ? `${avaliacao.motivo}. Adiada para o próximo dia útil` : avaliacao.motivo,
        })
        if (adiada)
          await this.nucleo.criar(ctx, agendamento, {
            origem: 'agendada',
            previstoPara: avaliacao.para,
            disponivelEm: avaliacao.para,
          })
      }
      await ctx.tx.update(agendamentos).set({ proximaEm: proxima }).where(eq(agendamentos.id, id))
    })
  }
}
