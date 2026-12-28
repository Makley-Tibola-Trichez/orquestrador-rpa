import type { MensagemDaApi } from '@repo/models'
import type { IniciarTentativa } from './iniciar-tentativa'
import type { CanalComServidor, Registrador, RepositorioDeTentativas } from './portas'
import type { TentativasEmAndamento } from './tentativas-em-andamento'

/** O que fazer com cada mensagem do servidor. A ordem abaixo é a da vida de uma execução. */
export class TratarMensagem {
  constructor(
    private readonly canal: CanalComServidor,
    private readonly repositorio: RepositorioDeTentativas,
    private readonly emAndamento: TentativasEmAndamento,
    private readonly iniciarTentativa: IniciarTentativa,
    private readonly registrar: Registrador,
  ) {}

  executar(m: MensagemDaApi) {
    switch (m.tipo) {
      // Conexão aceita. O que não foi confirmado antes da queda é reenviado a partir da última linha gravada
      case 'ola_ok':
        for (const [id, ate] of Object.entries(m.sequencias)) this.emAndamento.acompanhar(id, ate)
        this.registrar('Conectado ao orquestrador')
        break
      // "Pode rodar mais uma?" Quem controla as vagas é o servidor, então a resposta é sempre sim
      case 'oferta':
        this.canal.enviar({ tipo: 'aceitar', tentativaId: m.tentativaId })
        break
      case 'iniciar':
        this.iniciarTentativa.executar(m.ordem)
        break
      case 'cancelar':
        this.repositorio.pedirCancelamento(m.tentativaId)
        break
      case 'logs_ok':
        this.emAndamento.obter(m.tentativaId)?.confirmarLogs(m.ate)
        break
      // O servidor gravou o resultado: só agora os arquivos podem ser apagados
      case 'encerrada_ok':
        this.emAndamento.esquecer(m.tentativaId)
        this.registrar(`Tentativa ${m.tentativaId} encerrada`)
        break
    }
  }
}
