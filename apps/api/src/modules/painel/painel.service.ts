import { Inject, Injectable } from '@nestjs/common'
import type { Painel, TipoEvento } from '@repo/models'
import { ErroApi } from '@repo/servidor'
import { EventosRepository } from '../eventos/eventos.repository'
import { PainelRepository } from './painel.repository'

const PROBLEMAS: TipoEvento[] = [
  'execucao_falhou',
  'execucao_interrompida',
  'execucao_demorando',
  'vm_offline',
]
const ITENS_POR_LISTA = 8

@Injectable()
export class PainelService {
  constructor(
    @Inject(PainelRepository) private readonly repositorio: PainelRepository,
    @Inject(EventosRepository) private readonly eventos: EventosRepository,
  ) {}

  async montar(): Promise<Painel> {
    const [totais, porDia, proximas, problemas] = await Promise.all([
      this.repositorio.somarTotais(),
      this.repositorio.listarPorDia(),
      this.repositorio.listarProximas(ITENS_POR_LISTA),
      this.eventos.listarUltimos(PROBLEMAS, ITENS_POR_LISTA),
    ])
    if (!totais) throw new ErroApi(500, 'interno', 'Não foi possível montar o painel.')
    return {
      ...totais,
      porDia,
      proximas,
      problemas: problemas.map((evento) => ({ ...evento, em: evento.em.toISOString() })),
    }
  }
}
