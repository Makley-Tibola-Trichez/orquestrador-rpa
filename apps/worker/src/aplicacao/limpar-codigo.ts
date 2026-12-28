/** Versões baixadas e sem uso há este tempo são apagadas. É maior que o tempo limite máximo (7 dias). */
export const DIAS_SEM_USO = 15

export interface VersaoGuardada {
  pasta: string
  usadaEm: number
}
export interface ArmazemDeCodigo {
  listarVersoes: () => VersaoGuardada[]
  apagar: (pasta: string) => void
}

/** Caso de uso periódico: não deixa as versões antigas do código encherem o disco da VM. */
export class LimparCodigo {
  constructor(private readonly armazem: ArmazemDeCodigo) {}

  executar(agora = Date.now()) {
    const limite = agora - DIAS_SEM_USO * 86_400_000
    for (const { pasta, usadaEm } of this.armazem.listarVersoes())
      if (usadaEm < limite) this.armazem.apagar(pasta)
  }
}
