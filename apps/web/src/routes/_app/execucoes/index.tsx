import { PageHeader } from '@repo/global'
import { createFileRoute } from '@tanstack/react-router'
import { ListaExecucoes } from '~/modules/execucoes/lista-execucoes'

const Pagina = () => (
  <div className="flex flex-col gap-6">
    <PageHeader title="Execuções" />
    <ListaExecucoes />
  </div>
)

export const Route = createFileRoute('/_app/execucoes/')({ component: Pagina })
