import type { StatCardProps } from './stat-card.models'

/** Número de destaque de painéis e relatórios, como os cartões do protótipo (S-Painel, A-Financeiro). */
export const StatCard = ({ title, value, detail }: StatCardProps) => (
  <div className="flex flex-col gap-1 rounded-card bg-card px-4 py-3.5 shadow-low">
    <span className="text-[13px] text-muted-foreground">{title}</span>
    <strong className="text-2xl leading-[1.2] font-bold tabular-nums">{value}</strong>
    {detail ? <span className="text-xs text-muted-foreground">{detail}</span> : null}
  </div>
)
