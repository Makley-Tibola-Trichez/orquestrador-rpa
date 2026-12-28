import type { EstadoExecucao, Execucao } from '@repo/models'
import { Badge } from '@repo/shared'
import { ESTADOS } from '~/lib/formato'

export const SeloEstado = ({ estado }: { estado: EstadoExecucao }) => (
  <Badge variant={ESTADOS[estado].variante}>{ESTADOS[estado].rotulo}</Badge>
)

/** Só uma execução pulada por alguém fica como "não rodou" antes da hora dela. */
export const foiPulada = (e: Execucao) => e.estado === 'ignorada' && Date.parse(e.previstoPara) > Date.now()

export const SeloExecucao = ({ execucao }: { execucao: Execucao }) =>
  foiPulada(execucao) ? <Badge variant="tagWarning">Pulada</Badge> : <SeloEstado estado={execucao.estado} />

export const SeloAtivo = ({ ativo, inativo = 'Inativo' }: { ativo: boolean; inativo?: string }) => (
  <Badge variant={ativo ? 'tagSuccess' : 'tagMuted'}>{ativo ? 'Ativo' : inativo}</Badge>
)
