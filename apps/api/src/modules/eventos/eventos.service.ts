import { Inject, Injectable } from '@nestjs/common'
import type { TipoEvento } from '@repo/models'
import { BancoService } from '../../db/banco.service'
import { AlertasRepository } from '../alertas/alertas.repository'
import { AvisosService } from '../avisos/avisos.service'
import { EventosRepository } from './eventos.repository'

const DIAS_GUARDADOS = 30

/** Acontecimentos que interessam a quem acompanha: falhas, VMs offline, execuções puladas. */
@Injectable()
export class EventosService {
  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(EventosRepository) private readonly repositorio: EventosRepository,
    @Inject(AlertasRepository) private readonly alertas: AlertasRepository,
    @Inject(AvisosService) private readonly avisos: AvisosService,
  ) {}

  async listar(pagina: number, porPagina: number) {
    return { ...(await this.repositorio.listar(pagina, porPagina)), pagina, porPagina }
  }

  /**
   * Grava o evento e, junto, uma entrega para cada alerta interessado. O envio acontece depois, em
   * `AlertasService.enviarPendentes`: um webhook fora do ar não atrapalha a execução.
   */
  registrar(tipo: TipoEvento, titulo: string, execucaoId: string | null = null) {
    return this.banco.transacao(async () => {
      const evento = await this.repositorio.inserir({ tipo, titulo, execucaoId })
      if (!evento) return
      await this.alertas.criarEntregas(evento.id, tipo)
      this.avisos.avisar({ recurso: 'eventos' })
    })
  }

  apagarAntigos() {
    return this.repositorio.apagarAntigos(DIAS_GUARDADOS)
  }
}
