import { Inject, Injectable } from '@nestjs/common'
import type { CalendarioEntrada } from '@repo/models'
import { naoEncontrado } from '@repo/servidor'
import { ProjecaoService } from '../agendamentos/projecao.service'
import { CalendariosRepository } from './calendarios.repository'

@Injectable()
export class CalendariosService {
  constructor(
    @Inject(CalendariosRepository) private readonly repositorio: CalendariosRepository,
    @Inject(ProjecaoService) private readonly projecao: ProjecaoService,
  ) {}

  listar() {
    return this.repositorio.listar()
  }

  criar(dados: CalendarioEntrada) {
    return this.repositorio.inserir(this.ordenar(dados))
  }

  async alterar(id: string, dados: CalendarioEntrada) {
    const alterado = await this.repositorio.atualizar(id, this.ordenar(dados))
    if (!alterado) throw naoEncontrado('Calendário')
    await this.projecao.refazerDe({ calendarioId: id })
    return alterado
  }

  /** Registro em uso é recusado pelo banco (chave estrangeira) e chega à tela como erro 409. */
  remover(id: string) {
    return this.repositorio.remover(id)
  }

  /** Guarda os dias em ordem e sem repetição; no repetido, vale o último informado. */
  private ordenar(dados: CalendarioEntrada) {
    const unicos = new Map(dados.dias.map((d) => [d.dia, d]))
    return { ...dados, dias: [...unicos.values()].toSorted((a, b) => a.dia.localeCompare(b.dia)) }
  }
}
