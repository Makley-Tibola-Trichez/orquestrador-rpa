import { Inject, Injectable } from '@nestjs/common'
import type { Bloqueios } from '../../dominio/agenda'
import { AgendamentosRepository, type LinhaAgendamento } from './agendamentos.repository'

/** Junta calendário e dias pulados à mão no formato que as regras de `dominio/agenda` usam. */
@Injectable()
export class BloqueiosService {
  constructor(@Inject(AgendamentosRepository) private readonly repositorio: AgendamentosRepository) {}

  async montar(
    agendamento: Pick<LinhaAgendamento, 'id' | 'calendarioId' | 'acaoDiaBloqueado' | 'pularVespera'>,
  ): Promise<Bloqueios> {
    const calendario = agendamento.calendarioId
      ? await this.repositorio.buscarCalendario(agendamento.calendarioId)
      : undefined
    const pulados = await this.repositorio.listarDiasPulados(agendamento.id)
    return {
      calendario: calendario ?? null,
      acao: agendamento.acaoDiaBloqueado,
      pularVespera: agendamento.pularVespera,
      pulados: new Map(pulados.map((p) => [p.dia, p.motivo])),
    }
  }
}
