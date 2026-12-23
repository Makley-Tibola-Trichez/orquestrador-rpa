import { createFileRoute } from '@tanstack/react-router'
import { consultas } from '~/lib/consultas'
import { TelaAutomacao } from '~/modules/automacoes/tela-automacao'

const Pagina = () => <TelaAutomacao key={Route.useParams().id} id={Route.useParams().id} />

export const Route = createFileRoute('/_app/automacoes/$id')({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(consultas.automacao(params.id)),
  component: Pagina,
})
