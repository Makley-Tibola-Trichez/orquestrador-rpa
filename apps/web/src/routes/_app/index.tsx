import { createFileRoute } from '@tanstack/react-router'
import { consultas } from '~/lib/consultas'
import { TelaPainel } from '~/modules/painel/tela-painel'

export const Route = createFileRoute('/_app/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(consultas.painel),
  component: TelaPainel,
})
