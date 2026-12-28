import { Tentativa } from '../dominio/tentativa'
import type { RegistroDaTentativa, RepositorioDeTentativas } from './portas'

interface Acompanhada {
  tentativa: Tentativa
  registro: RegistroDaTentativa
}

/** Tentativas que este worker está acompanhando. A lista nasce do disco e muda conforme chegam ordens. */
export class TentativasEmAndamento {
  private readonly porId = new Map<string, Acompanhada>()

  constructor(private readonly repositorio: RepositorioDeTentativas) {
    for (const id of repositorio.listarIds()) this.acompanhar(id)
  }

  get ids() {
    return [...this.porId.keys()]
  }

  /** Chamar de novo para a mesma tentativa recomeça a leitura a partir da última linha confirmada. */
  acompanhar(id: string, ultimaConfirmada?: number) {
    this.porId.set(id, {
      tentativa: new Tentativa(id, ultimaConfirmada),
      registro: this.repositorio.abrir(id),
    })
  }

  tem(id: string) {
    return this.porId.has(id)
  }

  obter(id: string) {
    return this.porId.get(id)?.tentativa
  }

  todas() {
    return this.porId.values()
  }

  esquecer(id: string) {
    this.porId.delete(id)
    this.repositorio.remover(id)
  }
}
