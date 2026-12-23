import type { PreviaExecucao } from '@repo/models'
import { Badge } from '@repo/shared'
import type { ReactNode } from 'react'
import { dataHora, diaCompleto } from '~/lib/formato'

const SELOS = {
  executa: { rotulo: 'Vai rodar', variante: 'tagSuccess' },
  pulada: { rotulo: 'Pulada', variante: 'tagMuted' },
  adiada: { rotulo: 'Adiada', variante: 'tagWarning' },
} as const

interface PreviaProps {
  itens: PreviaExecucao[]
  fuso: string
  acao?: (item: PreviaExecucao) => ReactNode
}

export const Previa = ({ itens, fuso, acao }: PreviaProps) => (
  <ul className="flex flex-col divide-y divide-border">
    {itens.length === 0 ? <li className="py-2 text-muted-foreground">Nenhuma execução prevista.</li> : null}
    {itens.map((item) => (
      <li key={`${item.dia}-${item.em}`} className="flex flex-wrap items-center gap-3 py-2">
        <span className="w-32 shrink-0">{dataHora(item.em, fuso)}</span>
        <Badge variant={SELOS[item.situacao].variante}>{SELOS[item.situacao].rotulo}</Badge>
        <span className="min-w-0 flex-1 text-muted-foreground">
          {item.motivo}
          {item.situacao === 'adiada' ? ` (era ${diaCompleto(item.dia)})` : ''}
        </span>
        {acao?.(item)}
      </li>
    ))}
  </ul>
)
