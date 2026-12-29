import { idSchema } from '@repo/models'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { consultas } from '~/lib/consultas'
import { TelaFila } from '~/modules/filas/tela-fila'

const Pagina = () => {
  const { id } = Route.useParams()
  const { item } = Route.useSearch()
  const navegar = Route.useNavigate()
  return (
    <TelaFila
      key={id}
      id={id}
      itemId={item}
      abrirItem={(itemId) => void navegar({ search: { item: itemId } })}
    />
  )
}

export const Route = createFileRoute('/_app/filas/$id')({
  validateSearch: z.object({ item: idSchema.optional().catch(undefined) }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(consultas.fila(params.id)),
  component: Pagina,
})
