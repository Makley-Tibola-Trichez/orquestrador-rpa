import type { CanalComServidor } from './portas'
import type { TentativasEmAndamento } from './tentativas-em-andamento'

/** Caso de uso, repetido várias vezes por segundo: envia ao servidor o que há de novo em cada tentativa. */
export class EnviarAndamento {
  constructor(
    private readonly emAndamento: TentativasEmAndamento,
    private readonly canal: CanalComServidor,
  ) {}

  executar() {
    if (!this.canal.pronto) return
    for (const { tentativa, registro } of this.emAndamento.todas()) {
      if (!tentativa.podeEnviar) continue
      // O fim é lido antes dos logs: se já acabou, tudo o que falta está no arquivo
      const situacao = registro.situacao()
      const encerramento = tentativa.encerramento(situacao)
      const linhas = registro.linhasDepoisDe(tentativa.confirmadaAte)
      for (const mensagem of tentativa.proximasMensagens(situacao.inicio, encerramento, linhas))
        this.canal.enviar(mensagem)
    }
  }
}
