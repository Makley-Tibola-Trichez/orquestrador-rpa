import { DataTableGrid } from '../data-table/data-table-grid'
import type { InfiniteDataTableProps } from '../data-table/data-table.models'
import { useLoadMoreSentinel } from '../hooks/use-load-more-sentinel'

const LINHAS_CARREGANDO = 3

export const InfiniteDataTable = <TData extends object>({
  table,
  onLoadMore,
  hasNextPage,
  isFetchingNextPage,
  emptyMessage,
  loadMoreDistance = 200,
  ...fixacao
}: InfiniteDataTableProps<TData>) => {
  const sentinela = useLoadMoreSentinel({
    onReach: onLoadMore,
    enabled: hasNextPage && !isFetchingNextPage,
  })

  return (
    <DataTableGrid
      table={table}
      emptyMessage={emptyMessage}
      {...fixacao}
      loadingRows={isFetchingNextPage ? LINHAS_CARREGANDO : 0}
    >
      {hasNextPage ? ( // Sobrepõe as últimas linhas (margem negativa): a carga dispara a `loadMoreDistance` px do fim,
        // inclusive dentro de maxHeight, onde o rootMargin do observer não alcança
        <div
          ref={sentinela}
          aria-hidden
          className="pointer-events-none"
          style={{ height: loadMoreDistance, marginTop: -loadMoreDistance }}
        />
      ) : null}
      {hasNextPage || isFetchingNextPage ? null : (
        <p className="border-t border-border px-4 py-3 text-center text-sm text-muted-foreground">
          {table.getRowModel().rows.length === 0 ? '' : 'Todos os registros foram carregados.'}
        </p>
      )}
    </DataTableGrid>
  )
}
