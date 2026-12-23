import type { EstadoExecucao } from '@repo/models'
import { Badge } from '@repo/shared'
import { ESTADOS } from '~/lib/formato'

export const SeloEstado = ({ estado }: { estado: EstadoExecucao }) => (
  <Badge variant={ESTADOS[estado].variante}>{ESTADOS[estado].rotulo}</Badge>
)

export const SeloAtivo = ({ ativo, inativo = 'Inativo' }: { ativo: boolean; inativo?: string }) => (
  <Badge variant={ativo ? 'tagSuccess' : 'tagMuted'}>{ativo ? 'Ativo' : inativo}</Badge>
)
