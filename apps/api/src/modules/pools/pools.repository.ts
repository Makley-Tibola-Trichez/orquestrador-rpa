import { Inject, Injectable } from '@nestjs/common'
import type { PoolEntrada } from '@repo/models'
import { eq, sql } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { pools } from '../../db/schema'

@Injectable()
export class PoolsRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  /** Cada pool com a contagem de VMs e de execuções, para a tela. */
  async listar() {
    const { rows } = await this.banco.conexao.execute(sql`
      select p.id, p.nome, p.descricao, p.limite_por_vm as "limitePorVm", p.pausado,
        p.limite_fila_por_vm as "limiteFilaPorVm",
        (select count(*)::int from workers w where w.pool_id = p.id and w.ativo) as vms,
        (select count(*)::int from workers w where w.pool_id = p.id and w.ativo
          and w.ultimo_sinal_em > now() - interval '35 seconds') as "vmsOnline",
        (select count(*)::int from execucoes e where e.pool_id = p.id
          and e.estado in ('pendente', 'em_execucao', 'cancelando')) as rodando,
        (select count(*)::int from execucoes e where e.pool_id = p.id
          and e.estado in ('na_fila', 'atrasada', 'aguardando_retentativa')) as "naFila"
      from pools p order by p.nome`)
    return rows
  }

  async inserir(dados: PoolEntrada) {
    const [linha] = await this.banco.conexao.insert(pools).values(dados).returning()
    return linha
  }

  async atualizar(id: string, dados: PoolEntrada) {
    const [linha] = await this.banco.conexao.update(pools).set(dados).where(eq(pools.id, id)).returning()
    return linha
  }

  async remover(id: string) {
    await this.banco.conexao.delete(pools).where(eq(pools.id, id))
  }
}
