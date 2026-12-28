import type { Encerramento, LinhaWorker, MensagemDoWorker, Ordem } from '@repo/models'
import type { Tarefa } from '../dominio/tarefa'
import type { Inicio, Situacao } from '../dominio/tentativa'

// Portas: o que os casos de uso precisam do mundo de fora, sem saber como é feito. Quem implementa são as
// classes de `infraestrutura`, ligadas em `main.ts` e `executor.ts`.

export type Registrador = (mensagem: string) => void

// ---- Usadas pelo worker

/** Tentativas guardadas em disco: sobrevivem a reinícios do worker e a quedas do servidor. */
export interface RepositorioDeTentativas {
  listarIds: () => string[]
  /** Reserva a pasta da tentativa. Devolve `false` se ela já existia. */
  criar: (id: string) => boolean
  prepararTarefa: (ordem: Ordem) => Tarefa
  abrir: (id: string) => RegistroDaTentativa
  pedirCancelamento: (id: string) => void
  gravarFim: (id: string, fim: Encerramento) => void
  remover: (id: string) => void
}

/** Leitura dos arquivos de uma tentativa. */
export interface RegistroDaTentativa {
  situacao: () => Situacao
  /** Próximo lote de linhas de log depois da informada. */
  linhasDepoisDe: (sequencia: number) => LinhaWorker[]
}

/** Abre um processo separado, que continua vivo se o worker for reiniciado. */
export interface LancadorDeExecutor {
  lancar: (tentativaId: string, tarefa: Tarefa) => void
}

export interface CanalComServidor {
  readonly pronto: boolean
  enviar: (mensagem: MensagemDoWorker) => void
}

// ---- Usadas pelo executor

/** Pasta da tentativa vista por quem executa. */
export interface PastaDaExecucao {
  gravarInicio: (inicio: Inicio) => void
  gravarFim: (fim: Encerramento) => void
  gravarRoteiro: (conteudo: string) => string
  anexarLinhas: (linhas: LinhaWorker[]) => void
  pulsar: () => void
  cancelamentoPedido: () => boolean
}

/** Coloca o código da automação nesta máquina. */
export interface FonteDeCodigo {
  /** Devolve a pasta pronta para uso e a versão baixada, quando houver. */
  obter: (tarefa: Tarefa, acompanhamento: AcompanhamentoDeProcesso) => Promise<CodigoPronto>
}
export interface CodigoPronto {
  pasta: string
  commit?: string
}

export interface AcompanhamentoDeProcesso {
  aoEscrever: (nivel: 'info' | 'erro', linha: string) => void
  /** Recebe o processo aberto, para que ele possa ser encerrado. */
  aoAbrir: (processo: ProcessoAberto) => void
}
export interface ProcessoAberto {
  matar: () => void
}

export interface ExecutorDeProgramas {
  /** Roda o script e devolve o código de saída. Rejeita se não conseguir abrir o programa. */
  executarRoteiro: (
    roteiro: { arquivo: string; pasta: string; tarefa: Tarefa },
    acompanhamento: AcompanhamentoDeProcesso,
  ) => Promise<number | null>
}
