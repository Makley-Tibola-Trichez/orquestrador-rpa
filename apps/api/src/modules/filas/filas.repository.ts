import { Inject, Injectable } from '@nestjs/common'
import { ESTADOS_ITEM, type EstadoItem } from '@repo/models'
import { eq, type SQL, sql } from 'drizzle-orm'
import { iso } from '../../db/banco'
import { BancoService } from '../../db/banco.service'
import { automacoes, filas } from '../../db/schema'

interface LinhaFila extends Record<string, unknown> {
  id: string
  nome: string
  pool: string
  ativo: boolean
  pausada: boolean
  motivoPausa: string | null
  configurada: boolean
  poolPausado: boolean
  vagasPorVm: number
  vms: number
  vmsOnline: number
  semKafka: boolean
  maisAntigoEm: string | null
  contagem: Partial<Record<EstadoItem, number>>
}

const semItens = () =>
  Object.fromEntries(ESTADOS_ITEM.map((estado) => [estado, 0])) as Record<EstadoItem, number>

@Injectable()
export class FilasRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  listar() {
    return this.consultar(sql`true`)
  }

  async buscar(id: string) {
    const [fila] = await this.consultar(sql`a.id = ${id}`)
    return fila
  }

  /** O que é preciso para registrar um item, sem contar nada. */
  async buscarParaRegistro(id: string) {
    const [fila] = await this.banco.conexao
      .select({ id: automacoes.id, comando: automacoes.comando, prioridade: automacoes.prioridade })
      .from(filas)
      .innerJoin(automacoes, eq(automacoes.id, filas.automacaoId))
      .where(eq(filas.automacaoId, id))
    return fila
  }

  /** Verdadeiro se a fila existe. Retomar também zera a contagem que a teria pausado. */
  async definirPausa(id: string, pausada: boolean, motivoPausa: string | null) {
    const linhas = await this.banco.conexao
      .update(filas)
      .set({ pausada, motivoPausa, ...(pausada ? {} : { falhasSeguidas: 0 }) })
      .where(eq(filas.automacaoId, id))
      .returning({ id: filas.automacaoId })
    return linhas.length > 0
  }

  private async consultar(filtro: SQL) {
    const { rows } = await this.banco.conexao.execute<LinhaFila>(sql`
      select a.id, a.nome, p.nome as pool, a.ativo, f.pausada, f.motivo_pausa as "motivoPausa",
        a.comando <> '' as configurada, p.pausado as "poolPausado", p.limite_fila_por_vm as "vagasPorVm",
        v.vms, v.online as "vmsOnline",
        (select ${iso(sql`min(i.criado_em)`)} from fila_itens i
          where i.fila_id = a.id and i.estado = 'disponivel') as "maisAntigoEm",
        exists (select 1 from fila_itens i where i.fila_id = a.id and i.estado = 'recebido'
          and i.criado_em < now() - interval '30 seconds') as "semKafka",
        coalesce((select jsonb_object_agg(c.estado, c.total) from (
          select i.estado, count(*)::int as total from fila_itens i where i.fila_id = a.id group by i.estado) c),
          '{}') as contagem
      from filas f join automacoes a on a.id = f.automacao_id join pools p on p.id = a.pool_id
      cross join lateral (
        select count(*)::int as vms,
          count(*) filter (where w.ultimo_sinal_em > now() - interval '35 seconds')::int as online
        from workers w where w.pool_id = p.id and w.ativo and not w.pausado
          and (w.id in (select x.worker_id from filas_vms x where x.fila_id = a.id)
            or not exists (select 1 from filas_vms x where x.fila_id = a.id))) v
      where ${filtro} order by a.nome`)
    return rows.map((linha) => ({ ...linha, contagem: { ...semItens(), ...linha.contagem } }))
  }
}
