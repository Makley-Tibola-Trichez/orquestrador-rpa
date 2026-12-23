import { PageHeader } from '@repo/global'
import { createFileRoute } from '@tanstack/react-router'
import { ListaAgendamentos } from '~/modules/agendamentos/lista-agendamentos'

const Pagina = () => (
  <div className="flex flex-col gap-6">
    <PageHeader title="Agendamentos" />
    <ListaAgendamentos />
  </div>
)

export const Route = createFileRoute('/_app/agendamentos')({ component: Pagina })
