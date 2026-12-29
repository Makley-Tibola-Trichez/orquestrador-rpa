import { Inject, Injectable } from '@nestjs/common'
import type { Codigo, Ordem } from '@repo/models'
import { decifrar } from '@repo/servidor'
import type { automacoes } from '../../db/schema'
import { comItemJson } from '../../dominio/item-json'
import { env } from '../../env'
import { ItensRepository } from '../filas/itens.repository'
import { DespachoRepository } from './despacho.repository'
import type { LinhaExecucao } from './execucoes.repository'

/** "Sem limite" para a VM: perto do maior prazo que um temporizador do Node aceita (24,8 dias). */
const SEM_LIMITE_MIN = 24 * 24 * 60

const juntar = (lista: Array<{ nome: string; valor: string }>) =>
  Object.fromEntries(lista.map(({ nome, valor }) => [nome, valor]))

const abrir = (cifrado: string) => decifrar(cifrado, env.CHAVE_CIFRA)

/** Junta tudo o que a VM precisa para uma tentativa. É por isso que nada precisa ser configurado nela. */
@Injectable()
export class OrdemService {
  constructor(
    @Inject(DespachoRepository) private readonly repositorio: DespachoRepository,
    @Inject(ItensRepository) private readonly itens: ItensRepository,
  ) {}

  async montar(
    execucao: LinhaExecucao,
    workerId: string,
    tentativaId: string,
    numero: number,
  ): Promise<Ordem | undefined> {
    const linha = await this.repositorio.buscarAutomacao(execucao.automacaoId)
    if (!linha) return undefined
    const { automacao } = linha
    const [ambiente, item] = await Promise.all([
      this.montarAmbiente(workerId, automacao.id),
      this.abrirItem(execucao),
    ])
    return {
      tentativaId,
      execucaoId: execucao.id,
      automacaoId: automacao.id,
      automacao: automacao.nome,
      numero,
      comando: {
        codigo: this.origemDoCodigo(automacao, linha.tokenCifrado ? abrir(linha.tokenCifrado) : null),
        diretorio: automacao.diretorio,
        preparacao: automacao.preparacao,
        comando: item ? comItemJson(automacao.comando, item.dados) : automacao.comando,
        cooperativo: automacao.cancelamentoCooperativo,
        mostrarJanela: automacao.mostrarJanela,
      },
      tempoLimiteS: (execucao.tempoLimiteMin ?? SEM_LIMITE_MIN) * 60,
      parametros: item ? { ...execucao.parametros, item } : execucao.parametros,
      variaveis: {
        ...ambiente.variaveis,
        ...(item ? { RPA_ITEM_ID: item.id, RPA_ITEM_REFERENCIA: item.referencia } : {}),
      },
      segredos: ambiente.segredos,
    }
  }

  /** O mais específico vence: a variável da VM vale mais que a global, e o segredo da automação, mais que todas. */
  private async montarAmbiente(workerId: string, automacaoId: string) {
    const globais = await this.repositorio.listarVariaveis()
    const daVm = (await this.repositorio.listarVariaveisDaVm(workerId)).map((v) => ({
      ...v,
      valor: abrir(v.valorCifrado),
    }))
    const segredos = await this.repositorio.listarSegredosCifrados(automacaoId)
    return {
      variaveis: { ...juntar(globais), ...juntar(daVm.filter((v) => !v.sigilosa)) },
      // Vai junto com os segredos para a VM esconder o valor no log
      segredos: {
        ...juntar(daVm.filter((v) => v.sigilosa)),
        ...Object.fromEntries(segredos.map((s) => [s.nome, abrir(s.cifrado)])),
      },
    }
  }

  private async abrirItem({ itemId }: LinhaExecucao) {
    const item = itemId ? await this.itens.buscar(itemId) : undefined
    if (!item?.dadosCifrados) return undefined
    return {
      id: item.id,
      referencia: item.referencia,
      tentativa: item.tentativas,
      dados: JSON.parse(abrir(item.dadosCifrados)) as Record<string, unknown>,
    }
  }

  private origemDoCodigo(automacao: typeof automacoes.$inferSelect, token: string | null): Codigo {
    if (automacao.origemCodigo === 'pasta') return { tipo: 'pasta', caminho: automacao.pastaLocal }
    return { tipo: 'git', url: automacao.gitlabUrl, referencia: automacao.gitReferencia, token }
  }
}
