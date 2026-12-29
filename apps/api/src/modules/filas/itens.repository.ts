import { Inject, Injectable } from '@nestjs/common'
import type { EstadoItem, FiltroItens } from '@repo/models'
import { and, asc, desc, eq, getTableColumns, inArray, isNotNull, lt, sql } from 'drizzle-orm'
import { BancoService } from '../../db/banco.service'
import { automacoes, filaItens, filaItensHistorico, filas, outbox, tentativas } from '../../db/schema'

export type LinhaItem = typeof filaItens.$inferSelect
type NovoItem = Pick<LinhaItem, 'referencia' | 'dadosCifrados' | 'prioridade' | 'criadoEm' | 'disponivelEm'>

/** O conteúdo fica de fora: nenhuma lista o devolve. */
const { dadosCifrados: _dadosCifrados, ...RESUMO } = getTableColumns(filaItens)

@Injectable()
export class ItensRepository {
  constructor(@Inject(BancoService) private readonly banco: BancoService) {}

  // ---- Consultas da tela

  async listar(filaId: string, filtro: FiltroItens) {
    const onde = and(
      eq(filaItens.filaId, filaId),
      filtro.estado ? eq(filaItens.estado, filtro.estado) : undefined,
      filtro.referencia ? sql`starts_with(${filaItens.referencia}, ${filtro.referencia})` : undefined,
    )
    const [itens, total] = await Promise.all([
      this.banco.conexao
        .select(RESUMO)
        .from(filaItens)
        .where(onde)
        .orderBy(desc(filaItens.criadoEm), filaItens.id)
        .limit(filtro.porPagina)
        .offset((filtro.pagina - 1) * filtro.porPagina),
      this.banco.conexao.$count(filaItens, onde),
    ])
    return { itens, total }
  }

  async buscar(id: string, filaId?: string) {
    const [item] = await this.banco.conexao
      .select()
      .from(filaItens)
      .where(and(eq(filaItens.id, id), filaId ? eq(filaItens.filaId, filaId) : undefined))
    return item
  }

  listarHistorico(itemId: string) {
    return this.banco.conexao
      .select()
      .from(filaItensHistorico)
      .where(eq(filaItensHistorico.itemId, itemId))
      .orderBy(filaItensHistorico.id)
  }

  // ---- Registro

  /** Grava os que ainda não existem. A ordem fixa evita que dois lotes iguais travem um ao outro. */
  async inserirNovos(filaId: string, autor: string, novos: NovoItem[]) {
    const emOrdem = novos.toSorted((a, b) => (a.referencia < b.referencia ? -1 : 1))
    return this.banco.conexao
      .insert(filaItens)
      .values(emOrdem.map((item) => ({ ...item, filaId, autor })))
      .onConflictDoNothing({ target: [filaItens.filaId, filaItens.referencia] })
      .returning({ id: filaItens.id, referencia: filaItens.referencia, estado: filaItens.estado })
  }

  buscarPorReferencias(filaId: string, referencias: string[]) {
    return this.banco.conexao
      .select({ id: filaItens.id, referencia: filaItens.referencia, estado: filaItens.estado })
      .from(filaItens)
      .where(and(eq(filaItens.filaId, filaId), inArray(filaItens.referencia, referencias)))
  }

  /** Chegaram pelo Kafka. Só os `recebido` mudam, então mensagem repetida não faz nada. */
  async liberar(ids: string[]) {
    const linhas = await this.banco.conexao
      .update(filaItens)
      .set({ estado: 'disponivel', atualizadoEm: new Date() })
      .where(and(inArray(filaItens.id, ids), eq(filaItens.estado, 'recebido')))
      .returning({ itemId: filaItens.id })
    await this.inserirHistorico(
      linhas.map(({ itemId }) => ({ itemId, de: 'recebido', para: 'disponivel', autor: 'sistema' })),
    )
    return linhas.length
  }

  async contarInexistentes(ids: string[]) {
    const unicos = [...new Set(ids)]
    return unicos.length - (await this.banco.conexao.$count(filaItens, inArray(filaItens.id, unicos)))
  }

  /** Mensagem para o Kafka, gravada junto com a mudança que ela anuncia. */
  async anunciar(mensagens: Array<typeof outbox.$inferInsert>) {
    if (mensagens.length > 0) await this.banco.conexao.insert(outbox).values(mensagens)
  }

  // ---- Leitura para mudar o estado

  async travar(id: string) {
    const [item] = await this.banco
      .exigirTransacao()
      .select()
      .from(filaItens)
      .where(eq(filaItens.id, id))
      .for('update')
    return item
  }

  /** Próximos de uma fila, na ordem em que devem sair. */
  listarProximos(filaId: string, limite: number) {
    return this.banco.conexao
      .select({ id: filaItens.id, prioridade: filaItens.prioridade })
      .from(filaItens)
      .where(
        and(
          eq(filaItens.filaId, filaId),
          eq(filaItens.estado, 'disponivel'),
          sql`${filaItens.disponivelEm} <= now()`,
        ),
      )
      .orderBy(desc(filaItens.prioridade), asc(filaItens.disponivelEm), asc(filaItens.criadoEm))
      .limit(limite)
  }

  /** Reserva o item para uma VM. Devolve `undefined` se outro o pegou, se ele mudou ou se a fila parou. */
  async travarDisponivel(id: string) {
    const [linha] = await this.banco
      .exigirTransacao()
      .select({ item: filaItens })
      .from(filaItens)
      .innerJoin(filas, eq(filas.automacaoId, filaItens.filaId))
      .where(and(eq(filaItens.id, id), eq(filaItens.estado, 'disponivel'), eq(filas.pausada, false)))
      .for('update', { of: filaItens, skipLocked: true })
    return linha?.item
  }

  /** Regras da fila e o código de saída da última tentativa, para decidir o destino do item. */
  async buscarRegras(filaId: string, execucaoId: string) {
    const [regras] = await this.banco.conexao
      .select({
        nome: automacoes.nome,
        retentativas: automacoes.retentativas,
        esperaRetentativaS: automacoes.esperaRetentativaS,
        codigosSemRetentativa: automacoes.codigosSemRetentativa,
        repetirInterrompida: automacoes.repetirInterrompida,
        codigoSaida: tentativas.codigoSaida,
      })
      .from(automacoes)
      .leftJoin(tentativas, eq(tentativas.execucaoId, execucaoId))
      .where(eq(automacoes.id, filaId))
      .orderBy(desc(tentativas.numero))
      .limit(1)
    return regras
  }

  // ---- Escrita

  async atualizar(id: string, dados: Partial<LinhaItem>) {
    await this.banco.conexao
      .update(filaItens)
      .set({ ...dados, atualizadoEm: new Date() })
      .where(eq(filaItens.id, id))
  }

  async inserirHistorico(passos: Array<typeof filaItensHistorico.$inferInsert>) {
    if (passos.length > 0) await this.banco.conexao.insert(filaItensHistorico).values(passos)
  }

  // ---- Situação da fila

  /** Conta mais um item que terminou mal e devolve o total em sequência. */
  async somarFalha(filaId: string) {
    const [fila] = await this.banco.conexao
      .update(filas)
      .set({ falhasSeguidas: sql`${filas.falhasSeguidas} + 1` })
      .where(eq(filas.automacaoId, filaId))
      .returning({ falhasSeguidas: filas.falhasSeguidas, pausada: filas.pausada })
    return fila
  }

  async zerarFalhas(filaId: string) {
    await this.banco.conexao
      .update(filas)
      .set({ falhasSeguidas: 0 })
      .where(and(eq(filas.automacaoId, filaId), sql`${filas.falhasSeguidas} > 0`))
  }

  async pausar(filaId: string, motivo: string) {
    await this.banco.conexao
      .update(filas)
      .set({ pausada: true, motivoPausa: motivo })
      .where(eq(filas.automacaoId, filaId))
  }

  /** Verdadeiro no máximo uma vez por hora para cada fila. */
  async reservarAlerta(filaId: string) {
    const linhas = await this.banco.conexao
      .update(filas)
      .set({ alertadaEm: new Date() })
      .where(
        and(
          eq(filas.automacaoId, filaId),
          sql`(${filas.alertadaEm} is null or ${filas.alertadaEm} < now() - interval '1 hour')`,
        ),
      )
      .returning({ id: filas.automacaoId })
    return linhas.length > 0
  }

  // ---- Retenção

  /** Apaga só o conteúdo. A referência fica para sempre, senão um item antigo poderia entrar de novo. */
  async apagarConteudos(dias: number) {
    const encerrados: EstadoItem[] = ['concluido', 'cancelado', 'falhou']
    await this.banco.conexao
      .update(filaItens)
      .set({ dadosCifrados: null })
      .where(
        and(
          isNotNull(filaItens.dadosCifrados),
          inArray(filaItens.estado, encerrados),
          lt(filaItens.encerradoEm, sql`now() - ${dias} * interval '1 day'`),
        ),
      )
  }
}
