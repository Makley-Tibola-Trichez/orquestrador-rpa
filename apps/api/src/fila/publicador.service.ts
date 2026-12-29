import { Inject, Injectable, Logger } from '@nestjs/common'
import { inArray, sql } from 'drizzle-orm'
import { BancoService } from '../db/banco.service'
import { outbox } from '../db/schema'
import { criarProdutor, TOPICOS } from './kafka'

const LOTE = 500
/** Item parado em `recebido` por mais tempo que isto tem a mensagem enviada de novo. */
const MINUTOS_ESPERANDO = 5

/** Envia ao Kafka as mensagens que a API gravou na outbox. */
@Injectable()
export class PublicadorService {
  private readonly log = new Logger('Publicador')
  private produtor?: ReturnType<typeof criarProdutor>

  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  async publicarTudo() {
    try {
      while ((await this.publicarLote()) === LOTE);
    } catch (erro) {
      // Alguns erros, como o de permissão, inutilizam o produtor para sempre: a próxima volta abre outro
      const antigo = this.produtor
      this.produtor = undefined
      await antigo?.disconnect().catch(() => undefined)
      throw erro
    }
  }

  /**
   * A linha só sai da outbox depois de o Kafka confirmar. Se o processo cair entre as duas coisas, a mensagem
   * vai repetida, e o consumidor ignora a repetição.
   */
  private publicarLote() {
    return this.banco.transacao(async () => {
      const mensagens = await this.banco.conexao
        .select()
        .from(outbox)
        .orderBy(outbox.id)
        .limit(LOTE)
        .for('update', { skipLocked: true })
      if (mensagens.length === 0) return 0
      const produtor = await this.conectar()
      for (const topico of ['itens', 'dlq'] as const) {
        const messages = mensagens
          .filter((m) => m.topico === topico)
          .map((m) => ({ key: m.chave, value: JSON.stringify(m.conteudo) }))
        if (messages.length > 0) await produtor.send({ topic: TOPICOS[topico].nome, messages })
      }
      await this.banco.conexao.delete(outbox).where(
        inArray(
          outbox.id,
          mensagens.map((m) => m.id),
        ),
      )
      return mensagens.length
    })
  }

  /** Rede de segurança para uma mensagem perdida no Kafka, por retenção vencida ou tópico recriado. */
  async conciliar() {
    const { rowCount } = await this.banco.conexao.execute(sql`
      with parados as (
        update fila_itens set atualizado_em = now() where id in (
          select i.id from fila_itens i
          where i.estado = 'recebido' and i.atualizado_em < now() - ${MINUTOS_ESPERANDO} * interval '1 minute'
            and not exists (select 1 from outbox o where o.topico = 'itens' and o.chave = i.id::text)
          order by i.atualizado_em limit 1000 for update skip locked)
        returning id, fila_id)
      insert into outbox (topico, chave, conteudo)
      select 'itens', id::text, jsonb_build_object('itemId', id, 'filaId', fila_id) from parados`)
    if (rowCount) this.log.warn(`${rowCount} itens parados em recebido foram enviados de novo`)
  }

  async parar() {
    await this.produtor?.disconnect()
  }

  private async conectar() {
    if (this.produtor) return this.produtor
    const produtor = criarProdutor()
    await produtor.connect()
    this.produtor = produtor
    return produtor
  }
}
