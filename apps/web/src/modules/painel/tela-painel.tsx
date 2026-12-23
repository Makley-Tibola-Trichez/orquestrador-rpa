import { PageHeader, StatCard } from '@repo/global'
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@repo/shared'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { consultas } from '~/lib/consultas'
import { dataHora, diaCurto, duracao } from '~/lib/formato'

const CARTAO = 'rounded-card bg-card p-5 shadow-low'
const GRAFICO = {
  concluidas: { label: 'Concluídas', color: 'var(--color-success)' },
  falhas: { label: 'Falhas', color: 'var(--color-destructive)' },
} satisfies ChartConfig

export const TelaPainel = () => {
  const { data: p } = useSuspenseQuery(consultas.painel)
  const encerradas = p.concluidas30d + p.falhas30d
  const sucesso = encerradas
    ? `${Math.round((100 * p.concluidas30d) / encerradas)}% de sucesso`
    : 'Sem execuções'

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Painel" description="O que está acontecendo agora e nos últimos 30 dias" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Rodando"
          value={String(p.rodando)}
          detail={`${p.demorando} demorando mais que o normal`}
        />
        <StatCard title="Na fila" value={String(p.naFila)} />
        <StatCard title="Em atraso" value={String(p.atrasadas)} detail="Sem VM disponível" />
        <StatCard title="VMs online" value={`${p.vmsOnline} de ${p.vmsTotal}`} />
        <StatCard
          title="Concluídas em 30 dias"
          value={p.concluidas30d.toLocaleString('pt-BR')}
          detail={sucesso}
        />
        <StatCard title="Tempo manual poupado em 30 dias" value={duracao(p.economia30dS)} />
      </div>

      <section className={CARTAO}>
        <h2 className="mb-4 text-base font-bold">Execuções nos últimos 14 dias</h2>
        <ChartContainer config={GRAFICO} className="h-56 w-full">
          <BarChart data={p.porDia} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="dia" tickFormatter={diaCurto} tickLine={false} axisLine={false} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="concluidas" stackId="dia" fill="var(--color-concluidas)" maxBarSize={36} />
            <Bar dataKey="falhas" stackId="dia" fill="var(--color-falhas)" maxBarSize={36} />
          </BarChart>
        </ChartContainer>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={CARTAO}>
          <h2 className="mb-3 text-base font-bold">Próximas execuções</h2>
          {p.proximas.length === 0 ? <p className="text-muted-foreground">Nada agendado.</p> : null}
          <ul className="flex flex-col gap-3">
            {p.proximas.map((proxima) => (
              <li key={proxima.agendamentoId} className="flex justify-between gap-4">
                <Link
                  to="/automacoes/$id"
                  params={{ id: proxima.automacaoId }}
                  className="min-w-0 truncate hover:underline"
                >
                  {proxima.automacao} · {proxima.agendamento}
                </Link>
                <span className="shrink-0 text-muted-foreground">{dataHora(proxima.em)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className={CARTAO}>
          <h2 className="mb-3 text-base font-bold">Problemas recentes</h2>
          {p.problemas.length === 0 ? <p className="text-muted-foreground">Nenhum problema.</p> : null}
          <ul className="flex flex-col gap-3">
            {p.problemas.map((evento) => (
              <li key={evento.id} className="flex justify-between gap-4">
                {evento.execucaoId ? (
                  <Link
                    to="/execucoes/$id"
                    params={{ id: evento.execucaoId }}
                    className="min-w-0 truncate hover:underline"
                  >
                    {evento.titulo}
                  </Link>
                ) : (
                  <span className="min-w-0 truncate">{evento.titulo}</span>
                )}
                <span className="shrink-0 text-muted-foreground">{dataHora(evento.em)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
