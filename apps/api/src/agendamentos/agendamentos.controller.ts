import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common'
import {
  type AgendamentoEntrada,
  agendamentoEntradaSchema,
  executarSchema,
  idSchema,
  type MetricasAgendamento,
  type PreviaExecucao,
  pularDiaSchema,
} from '@repo/models'
import { ErroApi, naoEncontrado, zod } from '@repo/servidor'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { type Conexao, db } from '../db/banco'
import { agendamentos, automacoes, diasPulados, execucoes, pools } from '../db/schema'
import { avaliarDia, cronValido, proximaOcorrencia } from '../dominio/agenda'
import { paraInstante, paraLocal } from '../dominio/tempo'
import { AgendaService } from '../execucoes/agenda.service'
import { DespachoService } from '../execucoes/despacho.service'
import { type LinhaAgendamento, NucleoService } from '../execucoes/nucleo.service'
import { Pessoa, type SessaoAtiva } from '../sessao/sessao'

const Id = () => Param('id', zod(idSchema))
const ativoSchema = z.object({ ativo: z.boolean() })
const QUANTIDADE_PREVIA = 10

const prever = (regra: LinhaAgendamento, bloqueios: Parameters<typeof avaliarDia>[2]) => {
  const previa: PreviaExecucao[] = []
  let em = proximaOcorrencia(regra, new Date())
  while (em && previa.length < QUANTIDADE_PREVIA) {
    const avaliacao = avaliarDia(em, regra.fuso, bloqueios)
    const { dia } = paraLocal(em, regra.fuso)
    previa.push({
      em: (avaliacao.situacao === 'adiada' ? avaliacao.para : em).toISOString(),
      dia,
      situacao: avaliacao.situacao,
      motivo: 'motivo' in avaliacao ? avaliacao.motivo : undefined,
      puladaManualmente: bloqueios.pulados.has(dia),
    })
    em = proximaOcorrencia(regra, em)
  }
  return previa
}

@Controller('agendamentos')
export class AgendamentosController {
  constructor(
    @Inject(AgendaService) private readonly agenda: AgendaService,
    @Inject(NucleoService) private readonly nucleo: NucleoService,
    @Inject(DespachoService) private readonly despacho: DespachoService,
  ) {}

  @Get()
  async listar() {
    const linhas = await db
      .select({ agendamento: agendamentos, automacao: automacoes.nome, pool: pools.nome })
      .from(agendamentos)
      .innerJoin(automacoes, eq(automacoes.id, agendamentos.automacaoId))
      .innerJoin(pools, eq(pools.id, agendamentos.poolId))
      .where(isNull(agendamentos.arquivadoEm))
      .orderBy(automacoes.nome, agendamentos.nome)
    const metricas = await this.metricas()
    return linhas.map(({ agendamento, automacao, pool }) => ({
      ...agendamento,
      automacao,
      pool,
      proximaEm: agendamento.ativo ? agendamento.proximaEm : null,
      metricas: metricas.get(agendamento.id) ?? {
        concluidas: 0,
        falhas: 0,
        mediaS: null,
        medianaS: null,
        economiaS: 0,
      },
    }))
  }

  /** Totais de sempre pelo resumo diário; a mediana usa as execuções ainda guardadas. */
  private async metricas() {
    const { rows } = await db.execute<MetricasAgendamento & Record<string, unknown> & { id: string }>(sql`
      select r.agendamento_id as id, sum(r.concluidas)::int as concluidas, sum(r.falhas)::int as falhas,
        sum(r.duracao_s) / nullif(sum(r.concluidas), 0) as "mediaS", sum(r.economia_s) as "economiaS",
        (select percentile_cont(0.5) within group (order by extract(epoch from t.encerrada_em - t.iniciada_em))
          from tentativas t join execucoes e on e.id = t.execucao_id
          where e.agendamento_id = r.agendamento_id and t.resultado = 'concluida') as "medianaS"
      from resumos r group by r.agendamento_id`)
    return new Map(rows.map(({ id, ...m }): [string, MetricasAgendamento] => [id, m]))
  }

  @Post()
  async criar(@Body(zod(agendamentoEntradaSchema)) dados: AgendamentoEntrada) {
    const ancora = this.calcularAncora(dados)
    const proximaEm = proximaOcorrencia({ ...dados, ancora }, new Date())
    if (dados.tipo === 'unica' && !proximaEm)
      throw new ErroApi(400, 'data_passada', 'A data e a hora já passaram.', {
        inicioLocal: 'Escolha um momento futuro',
      })
    return (
      await db
        .insert(agendamentos)
        .values({ ...dados, ancora, proximaEm })
        .returning()
    )[0]
  }

  @Put(':id')
  async alterar(@Id() id: string, @Body(zod(agendamentoEntradaSchema)) dados: AgendamentoEntrada) {
    return db.transaction(async (tx) => {
      const atual = await this.obter(id, tx)
      const mudouRegra =
        atual.tipo !== dados.tipo ||
        atual.intervaloMin !== dados.intervaloMin ||
        atual.inicioLocal !== dados.inicioLocal ||
        atual.fuso !== dados.fuso
      const ancora = mudouRegra ? this.calcularAncora(dados) : atual.ancora
      const proximaEm = proximaOcorrencia({ ...dados, ancora }, new Date())
      if (dados.tipo === 'unica' && mudouRegra && !proximaEm)
        throw new ErroApi(400, 'data_passada', 'A data e a hora já passaram.', {
          inicioLocal: 'Escolha um momento futuro',
        })
      // Execução adiada para o futuro seguia a regra antiga
      await tx.delete(execucoes).where(and(eq(execucoes.agendamentoId, id), eq(execucoes.estado, 'agendada')))
      return (
        await tx
          .update(agendamentos)
          .set({ ...dados, ancora, proximaEm })
          .where(eq(agendamentos.id, id))
          .returning()
      )[0]
    })
  }

  /** Pausar não acumula: ao voltar, conta a partir de agora. */
  @Put(':id/ativo')
  async alternar(@Id() id: string, @Body(zod(ativoSchema)) { ativo }: z.infer<typeof ativoSchema>) {
    return db.transaction(async (tx) => {
      const atual = await this.obter(id, tx)
      const proximaEm = ativo ? proximaOcorrencia(atual, new Date()) : null
      return (
        await tx.update(agendamentos).set({ ativo, proximaEm }).where(eq(agendamentos.id, id)).returning()
      )[0]
    })
  }

  /** Com histórico é arquivado, para as métricas continuarem; sem histórico é apagado. */
  @Delete(':id')
  @HttpCode(204)
  async remover(@Id() id: string) {
    await db.transaction(async (tx) => {
      await this.obter(id, tx)
      await tx.delete(execucoes).where(and(eq(execucoes.agendamentoId, id), eq(execucoes.estado, 'agendada')))
      const temHistorico = (await tx.$count(execucoes, eq(execucoes.agendamentoId, id))) > 0
      if (temHistorico)
        await tx
          .update(agendamentos)
          .set({ arquivadoEm: new Date(), ativo: false, proximaEm: null })
          .where(eq(agendamentos.id, id))
      else await tx.delete(agendamentos).where(eq(agendamentos.id, id))
    })
  }

  @Post(':id/executar')
  async executar(
    @Id() id: string,
    @Body(zod(executarSchema)) { parametros }: z.infer<typeof executarSchema>,
    @Pessoa() p: SessaoAtiva,
  ) {
    const execucao = await this.nucleo.transacao(async (ctx) => {
      const agendamento = await this.obter(id, ctx.tx)
      return this.nucleo.criar(ctx, agendamento, {
        origem: 'manual',
        previstoPara: new Date(),
        parametros,
        criadaPor: p.email,
      })
    })
    void this.despacho.despachar()
    return { id: execucao?.id }
  }

  @Get(':id/previa')
  async previaDoSalvo(@Id() id: string) {
    const agendamento = await this.obter(id)
    return prever(agendamento, await this.agenda.bloqueios(db, agendamento))
  }

  /** Prévia do formulário, antes de salvar. */
  @Post('previa')
  @HttpCode(200)
  async previa(@Body(zod(agendamentoEntradaSchema)) dados: AgendamentoEntrada) {
    const id = '00000000-0000-0000-0000-000000000000'
    const rascunho = { ...dados, id, ancora: this.calcularAncora(dados), proximaEm: null, arquivadoEm: null }
    return prever(rascunho, await this.agenda.bloqueios(db, rascunho))
  }

  @Post(':id/dias-pulados')
  @HttpCode(204)
  async pular(
    @Id() id: string,
    @Body(zod(pularDiaSchema)) { dia, motivo }: z.infer<typeof pularDiaSchema>,
    @Pessoa() p: SessaoAtiva,
  ) {
    await this.obter(id)
    await db
      .insert(diasPulados)
      .values({ agendamentoId: id, dia, motivo, criadoPor: p.email })
      .onConflictDoUpdate({ target: [diasPulados.agendamentoId, diasPulados.dia], set: { motivo } })
  }

  @Delete(':id/dias-pulados/:dia')
  @HttpCode(204)
  async voltarDia(@Id() id: string, @Param('dia', zod(z.iso.date())) dia: string) {
    await db.delete(diasPulados).where(and(eq(diasPulados.agendamentoId, id), eq(diasPulados.dia, dia)))
  }

  private async obter(id: string, conexao: Conexao = db) {
    const [agendamento] = await conexao
      .select()
      .from(agendamentos)
      .where(and(eq(agendamentos.id, id), isNull(agendamentos.arquivadoEm)))
      .for('update')
    if (!agendamento) throw naoEncontrado('Agendamento')
    return agendamento
  }

  private calcularAncora(dados: AgendamentoEntrada) {
    if (dados.tipo === 'cron' && !cronValido(dados.cron, dados.fuso))
      throw new ErroApi(400, 'cron_invalido', 'A expressão cron não é válida.', {
        cron: 'Expressão inválida',
      })
    const [dia, hora] = dados.inicioLocal.split('T')
    return dia && hora ? paraInstante(dia, hora, dados.fuso) : new Date()
  }
}
