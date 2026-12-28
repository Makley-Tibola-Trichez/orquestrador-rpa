import { Inject, Injectable } from '@nestjs/common'
import type { OrigemExecucao } from '@repo/models'
import { ConexoesService } from '../conexoes/conexoes.service'
import { DespachoRepository } from './despacho.repository'

/**
 * Cada VM tem duas cotas que não se misturam: a das execuções agendadas e sob demanda (`limitePorVm`) e a dos
 * itens de fila (`limiteFilaPorVm`). Por isso uma fila cheia nunca toma a vaga de uma agendada, nem o contrário.
 */
export type Cota = 'comum' | 'fila'

const cotaDe = (origem: OrigemExecucao): Cota => (origem === 'fila' ? 'fila' : 'comum')

/** Quantas vagas de uma cota estão tomadas por VM, por automação e por agendamento. */
export class Ocupacao {
  private readonly contagem = new Map<string, number>()

  ocupar(...ids: string[]) {
    for (const id of ids) this.contagem.set(id, this.de(id) + 1)
  }

  de(id: string) {
    return this.contagem.get(id) ?? 0
  }
}

@Injectable()
export class OcupacaoService {
  constructor(
    @Inject(DespachoRepository) private readonly repositorio: DespachoRepository,
    @Inject(ConexoesService) private readonly conexoes: ConexoesService,
  ) {}

  async medir(cota: Cota) {
    const ocupacao = new Ocupacao()
    const abertas = await this.repositorio.listarTentativasAbertas()
    for (const t of abertas)
      if (cotaDe(t.origem) === cota) ocupacao.ocupar(t.workerId, t.automacaoId, t.agendamentoId)

    // Processo que continua vivo numa execução já dada como interrompida também ocupa a vaga
    const conhecidas = new Set(abertas.map((t) => t.id))
    const soltas = this.conexoes
      .prontas()
      .flatMap(([vmId, { vivas }]) => [...vivas].map((id) => ({ vmId, id })))
      .filter(({ id }) => !conhecidas.has(id))
    if (soltas.length === 0) return ocupacao
    const origens = await this.repositorio.buscarOrigens(soltas.map(({ id }) => id))
    for (const { vmId, id } of soltas) {
      const origem = origens.get(id)
      // Sem registro no banco não dá para saber de qual cota é: conta nas duas
      if (!origem || cotaDe(origem) === cota) ocupacao.ocupar(vmId)
    }
    return ocupacao
  }
}
