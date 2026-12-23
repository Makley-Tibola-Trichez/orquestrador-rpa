import { createFileRoute } from '@tanstack/react-router'
import { consultas } from '~/lib/consultas'
import { TelaExecucao } from '~/modules/execucoes/tela-execucao'

const Pagina = () => <TelaExecucao key={Route.useParams().id} id={Route.useParams().id} />

export const Route = createFileRoute('/_app/execucoes/$id')({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(consultas.execucao(params.id)),
  component: Pagina,
})
