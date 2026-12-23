import { QueryCache, QueryClient } from '@tanstack/react-query'
import { ErroDaApi } from './api'

export const irParaLogin = () => {
  if (window.location.pathname === '/entrar') return
  const destino = `${window.location.pathname}${window.location.search}`
  window.location.assign(`/entrar?destino=${encodeURIComponent(destino)}`)
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (erro) => {
      if (erro instanceof ErroDaApi && erro.status === 401) irParaLogin()
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 5000,
      retry: (vezes, erro) =>
        vezes < 2 && !(erro instanceof ErroDaApi && erro.status >= 400 && erro.status < 500),
    },
  },
})
