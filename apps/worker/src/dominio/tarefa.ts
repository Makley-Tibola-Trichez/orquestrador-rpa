import { comandoSchema, type Ordem } from '@repo/models'
import { z } from 'zod'
import { ambienteLimpo } from './ambiente'

/** O que o worker entrega ao executor: a ordem do servidor já traduzida para esta máquina. */
export const tarefaSchema = z.object({
  /** Pasta da tentativa, por onde worker e executor se comunicam. */
  pasta: z.string(),
  /** Pasta onde ficam as versões baixadas desta automação. */
  pastaDoCodigo: z.string(),
  comando: comandoSchema,
  ambiente: z.record(z.string(), z.string()),
  tempoLimiteS: z.number(),
  /** Valores que nunca podem aparecer no log. */
  ocultar: z.array(z.string()),
})
export type Tarefa = z.infer<typeof tarefaSchema>

interface Local {
  pasta: string
  pastaDoCodigo: string
  arquivoDeParametros: string
  arquivoDeCancelamento: string
  ambienteDaMaquina: NodeJS.ProcessEnv
}

export const montarTarefa = (ordem: Ordem, local: Local): Tarefa => {
  const { codigo } = ordem.comando
  const token = codigo.tipo === 'git' && codigo.token ? [codigo.token] : []
  return {
    pasta: local.pasta,
    pastaDoCodigo: local.pastaDoCodigo,
    comando: ordem.comando,
    // A ordem importa: o que vem depois vence. As variáveis RPA_ são sempre as do orquestrador.
    ambiente: {
      ...ambienteLimpo(local.ambienteDaMaquina),
      PYTHONUTF8: '1',
      PYTHONUNBUFFERED: '1',
      ...ordem.variaveis,
      ...ordem.segredos,
      RPA_EXECUCAO_ID: ordem.execucaoId,
      RPA_TENTATIVA_ID: ordem.tentativaId,
      RPA_TENTATIVA_NUMERO: String(ordem.numero),
      RPA_PARAMETROS_ARQUIVO: local.arquivoDeParametros,
      RPA_CANCELAMENTO_ARQUIVO: local.arquivoDeCancelamento,
    },
    tempoLimiteS: ordem.tempoLimiteS,
    ocultar: [...Object.values(ordem.segredos), ...token],
  }
}
