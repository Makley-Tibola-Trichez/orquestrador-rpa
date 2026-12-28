import { AsyncLocalStorage } from 'node:async_hooks'
import { Injectable } from '@nestjs/common'
import { sql } from 'drizzle-orm'
import { type Conexao, db, type Tx } from './banco'

interface TransacaoAberta {
  tx: Tx
  /** Efeitos fora do banco, guardados até a confirmação. A chave evita repetir o mesmo efeito. */
  efeitos: Map<unknown, () => void>
}

/**
 * Acesso ao banco para os repositórios e controle de transação para os serviços.
 *
 * Como funciona: o serviço chama `transacao(...)` e, dentro dela, usa os repositórios normalmente. Cada
 * repositório lê `banco.conexao`, que devolve a transação aberta naquele fluxo ou, fora de uma, a conexão
 * comum. O `AsyncLocalStorage` do Node é o que liga cada fluxo assíncrono à sua transação, então ninguém
 * precisa passar `tx` de função em função.
 */
@Injectable()
export class BancoService {
  private readonly aberta = new AsyncLocalStorage<TransacaoAberta>()

  get conexao(): Conexao {
    return this.aberta.getStore()?.tx ?? db
  }

  /** Falha se o banco não responder. */
  async conferir() {
    await this.conexao.execute(sql`select 1`)
  }

  /** Para operações que só fazem sentido dentro de uma transação, como travar uma linha. */
  exigirTransacao() {
    const aberta = this.aberta.getStore()
    if (!aberta) throw new Error('Esta operação precisa rodar dentro de banco.transacao()')
    return aberta.tx
  }

  /** Tudo ou nada. Chamada dentro de outra transação, participa da que já está aberta. */
  async transacao<T>(operacao: () => Promise<T>): Promise<T> {
    if (this.aberta.getStore()) return operacao()
    const efeitos: TransacaoAberta['efeitos'] = new Map()
    const resultado = await db.transaction((tx) => this.aberta.run({ tx, efeitos }, operacao))
    // Só chega aqui se o banco confirmou; com erro, os efeitos são descartados junto com a transação
    for (const efeito of efeitos.values()) efeito()
    return resultado
  }

  /**
   * Agenda algo que não dá para desfazer (mensagem para uma VM, aviso ao navegador) para depois da
   * confirmação. Fora de uma transação, executa na hora.
   */
  aoConfirmar(efeito: () => void, chave: unknown = efeito) {
    const aberta = this.aberta.getStore()
    if (aberta) aberta.efeitos.set(chave, efeito)
    else efeito()
  }
}
