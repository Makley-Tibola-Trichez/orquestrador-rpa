import { Inject, Injectable } from '@nestjs/common'
import { FUSO_PADRAO, type Painel } from '@repo/models'
import { sql } from 'drizzle-orm'
import { iso } from '../../db/banco'
import { BancoService } from '../../db/banco.service'
import { PROXIMA_PREVISTA } from '../../db/consultas'

type Totais = Omit<Painel, 'porDia' | 'proximas' | 'problemas'>

const contar = (estados: string) =>
  sql.raw(`(select count(*)::int from execucoes where estado in (${estados}))`)

// O banco trabalha em UTC; os dias do painel seguem o horário de Brasília
const HOJE = sql`(now() at time zone ${sql.raw(`'${FUSO_PADRAO}'`)})::date`

@Injectable()
export class PainelRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  async somarTotais() {
    const { rows } = await this.banco.conexao.execute<Totais & Record<string, unknown>>(sql`select
      ${contar("'pendente','em_execucao','cancelando'")} as rodando,
      ${contar("'na_fila','aguardando_retentativa'")} as "naFila",
      ${contar("'atrasada'")} as atrasadas,
      (select count(*)::int from execucoes where estado = 'em_execucao' and demorando_desde is not null) as demorando,
      (select count(*)::int from workers where ativo) as "vmsTotal",
      (select count(*)::int from workers where ativo and ultimo_sinal_em > now() - interval '35 seconds') as "vmsOnline",
      coalesce(sum(concluidas), 0)::int as "concluidas30d", coalesce(sum(falhas), 0)::int as "falhas30d",
      coalesce(sum(economia_s), 0) as "economia30dS"
      from resumos where dia > ${HOJE} - 30`)
    return rows[0]
  }

  /** Últimos 14 dias, inclusive os que não tiveram execução. */
  async listarPorDia() {
    const { rows } = await this.banco.conexao.execute<
      Painel['porDia'][number]
    >(sql`select d::date::text as dia,
      coalesce(sum(r.concluidas), 0)::int as concluidas, coalesce(sum(r.falhas), 0)::int as falhas
      from generate_series(${HOJE} - 13, ${HOJE}, interval '1 day') d
      left join resumos r on r.dia = d::date group by d order by d`)
    return rows
  }

  async listarProximas(limite: number) {
    const { rows } = await this.banco.conexao.execute<Painel['proximas'][number]>(sql`
      select g.id as "agendamentoId", g.nome as agendamento, a.id as "automacaoId", a.nome as automacao,
        ${iso(PROXIMA_PREVISTA)} as em
      from agendamentos g join automacoes a on a.id = g.automacao_id
      where g.ativo and a.ativo and g.arquivado_em is null and g.proxima_em is not null
      order by ${PROXIMA_PREVISTA} limit ${limite}`)
    return rows
  }
}
