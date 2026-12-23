import { createFileRoute, redirect } from '@tanstack/react-router'
import { AppLayout } from '~/components/app-layout'
import { ErroAplicacao } from '~/components/erro-aplicacao'
import { ErroDaApi } from '~/lib/api'
import { consultas } from '~/lib/consultas'

export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ context, location }) => {
    try {
      await context.queryClient.ensureQueryData(consultas.sessao)
    } catch (erro) {
      if (erro instanceof ErroDaApi && erro.status === 401)
        throw redirect({ to: '/entrar', search: { destino: location.href } })
      throw erro
    }
  },
  component: AppLayout,
  errorComponent: ErroAplicacao,
})
