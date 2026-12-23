import { ListView } from '../list/list-view'
import type { InfiniteListProps } from '../list/list.models'
import { useLoadMoreSentinel } from '../hooks/use-load-more-sentinel'

const ITENS_CARREGANDO = 3

/** Lista com carga automática: pede a próxima página ao chegar perto do fim. Conteúdo via `renderItem`. */
export const InfiniteList = <TItem,>({
  onLoadMore,
  hasNextPage,
  isFetchingNextPage,
  loadMoreDistance = 200,
  ...visual
}: InfiniteListProps<TItem>) => {
  const sentinela = useLoadMoreSentinel({
    onReach: onLoadMore,
    enabled: hasNextPage && !isFetchingNextPage,
  })

  return (
    <ListView {...visual} loadingItems={isFetchingNextPage ? ITENS_CARREGANDO : 0}>
      {hasNextPage ? (
        // Sobrepõe os últimos itens (margem negativa): a carga dispara a `loadMoreDistance` px do fim,
        // independente da altura de cada item e também dentro de maxHeight
        <div
          ref={sentinela}
          aria-hidden
          className="pointer-events-none"
          style={{ height: loadMoreDistance, marginTop: -loadMoreDistance }}
        />
      ) : null}
      {hasNextPage || isFetchingNextPage || visual.items.length === 0 ? null : (
        <p className="border-t border-border px-4 py-3 text-center text-sm text-muted-foreground">
          Todos os itens foram carregados.
        </p>
      )}
    </ListView>
  )
}
