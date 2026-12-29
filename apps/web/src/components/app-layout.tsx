import { AppShell, type AppShellNavGroup } from '@repo/global'
import { Button } from '@repo/shared'
import { useQuery } from '@tanstack/react-query'
import { Link, type LinkProps, Outlet, useRouterState } from '@tanstack/react-router'
import {
  Bell,
  Bot,
  CalendarClock,
  CalendarOff,
  Inbox,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  LogOut,
  type LucideIcon,
  Network,
  Plug,
  Server,
  Users,
} from 'lucide-react'
import { useAcao } from '~/hooks/use-acao'
import { useAvisos } from '~/hooks/use-avisos'
import { api } from '~/lib/api'
import { consultas } from '~/lib/consultas'

const item = (label: string, icon: LucideIcon, to: NonNullable<LinkProps['to']>, atual: string) => ({
  label,
  icon,
  link: <Link to={to} />,
  active: to === '/' ? atual === '/' : atual.startsWith(to),
})

const montarMenu = (atual: string): AppShellNavGroup[] => [
  {
    ariaLabel: 'Operação',
    items: [
      item('Painel', LayoutDashboard, '/', atual),
      item('Execuções', ListChecks, '/execucoes', atual),
      item('Automações', Bot, '/automacoes', atual),
      item('Agendamentos', CalendarClock, '/agendamentos', atual),
      item('Filas', Inbox, '/filas', atual),
      item('Pools e VMs', Server, '/maquinas', atual),
    ],
  },
  {
    label: 'Cadastros',
    ariaLabel: 'Cadastros',
    items: [
      item('Processos e áreas', Network, '/processos', atual),
      item('Calendários', CalendarOff, '/calendarios', atual),
      item('Variáveis e segredos', KeyRound, '/variaveis', atual),
      item('Integrações', Plug, '/integracoes', atual),
      item('Alertas', Bell, '/alertas', atual),
      item('Usuários', Users, '/usuarios', atual),
    ],
  },
]

export const AppLayout = () => {
  useAvisos()
  const atual = useRouterState({ select: (estado) => estado.location.pathname })
  const { data: pessoa } = useQuery(consultas.sessao)
  const sair = useAcao(() => api.delete('sessao'), {
    recursos: [],
    aoConcluir: () => window.location.assign('/entrar'),
  })

  return (
    <AppShell
      header={
        <div className="flex items-center gap-2 px-2 py-1 text-base font-bold">
          <Bot className="size-6 text-primary" aria-hidden /> Orquestrador
        </div>
      }
      navGroups={montarMenu(atual)}
      footer={
        <div className="flex items-center justify-between gap-2 px-2">
          <span className="truncate" title={pessoa?.email}>
            {pessoa?.nome}
          </span>
          <Button variant="ghost" size="icon" aria-label="Sair" onClick={() => sair.mutate(undefined)}>
            <LogOut aria-hidden />
          </Button>
        </div>
      }
    >
      <Outlet />
    </AppShell>
  )
}
