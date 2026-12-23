import { useCallback } from 'react'
import type { UseLoadMoreSentinelOptions } from '../data-table/data-table.models'

/**
 * Ref para o elemento sentinela no fim da lista: chama `onReach` quando ele entra na área visível.
 * O sentinela já é posicionado `distance`px antes do fim (ver InfiniteDataTable). Sem useEffect: a ref de callback do React 19 devolve a função de limpeza.
 */
export const useLoadMoreSentinel = ({ onReach, enabled }: UseLoadMoreSentinelOptions) =>
  // useCallback necessário: a identidade da ref define quando o observer é recriado, e o React Compiler
  // não está ativo no Storybook. Recriar com `enabled` revalida se o sentinela ainda está visível.
  useCallback(
    (no: HTMLElement | null) => {
      if (!no || !enabled) return
      const observer = new IntersectionObserver(([entrada]) => {
        if (entrada?.isIntersecting) onReach()
      })
      observer.observe(no)
      return () => observer.disconnect()
    },
    [onReach, enabled],
  )
