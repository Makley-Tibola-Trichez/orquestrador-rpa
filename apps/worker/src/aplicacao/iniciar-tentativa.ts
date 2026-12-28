import type { Ordem } from '@repo/models'
import { falhou } from '../dominio/encerramento'
import type { LancadorDeExecutor, Registrador, RepositorioDeTentativas } from './portas'
import type { TentativasEmAndamento } from './tentativas-em-andamento'

/** Caso de uso: o servidor mandou executar. */
export class IniciarTentativa {
  constructor(
    private readonly repositorio: RepositorioDeTentativas,
    private readonly emAndamento: TentativasEmAndamento,
    private readonly lancador: LancadorDeExecutor,
    private readonly registrar: Registrador,
  ) {}

  executar(ordem: Ordem) {
    const id = ordem.tentativaId
    // Ordem repetida: a pasta já existe, então o processo já foi iniciado
    if (this.emAndamento.tem(id)) return
    this.registrar(`Iniciando ${ordem.automacao} (execução ${ordem.execucaoId}, tentativa ${ordem.numero})`)
    if (this.repositorio.criar(id)) this.lancar(ordem)
    this.emAndamento.acompanhar(id)
  }

  /** Um erro aqui vira o resultado da tentativa: aparece na tela em vez de se perder no console da VM. */
  private lancar(ordem: Ordem) {
    try {
      this.lancador.lancar(ordem.tentativaId, this.repositorio.prepararTarefa(ordem))
    } catch (erro) {
      const mensagem = erro instanceof Error ? erro.message : String(erro)
      this.repositorio.gravarFim(ordem.tentativaId, falhou(mensagem))
    }
  }
}
