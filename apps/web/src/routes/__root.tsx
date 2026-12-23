import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext } from '@tanstack/react-router'
import { ErroAplicacao } from '~/components/erro-aplicacao'
import { NaoEncontrado } from '~/components/nao-encontrado'
import { RootLayout } from '~/components/root-layout'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootLayout,
  errorComponent: ErroAplicacao,
  notFoundComponent: NaoEncontrado,
})
