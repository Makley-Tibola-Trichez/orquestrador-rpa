import { cn, Skeleton } from '@repo/shared'
import type { ListViewProps } from './list.models'

const itemCarregandoPadrao = () => (
  <div className="flex flex-col gap-2">
    <Skeleton className="h-4 w-1/3" />
    <Skeleton className="h-4 w-2/3" />
  </div>
)

/** Visual compartilhado por List e InfiniteList: borda, divisórias, vazio, carregando e rolagem interna. */
export const ListView = <TItem,>({
  items,
  getItemKey,
  renderItem,
  emptyMessage = 'Nenhum item encontrado.',
  loadingItems = 0,
  renderLoadingItem = itemCarregandoPadrao,
  itemClassName,
  maxHeight,
  estimatedItemHeight,
  'aria-label': ariaLabel,
  children,
}: ListViewProps<TItem>) => {
  const classeItem = cn(
    'px-4 py-3',
    // O navegador só desenha o que aparece e memoriza a altura real de cada item depois de medido
    estimatedItemHeight !== undefined && '[content-visibility:auto]',
    itemClassName,
  )
  const estiloItem =
    estimatedItemHeight === undefined
      ? undefined
      : { containIntrinsicBlockSize: `auto ${estimatedItemHeight}px` }

  return (
    <div className="overflow-clip rounded-card border border-border">
      <div className={cn(maxHeight && 'overflow-auto')} style={maxHeight ? { maxHeight } : undefined}>
        {items.length === 0 && loadingItems === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">{emptyMessage}</p>
        ) : (
          <ul aria-label={ariaLabel} className="divide-y divide-border">
            {items.map((item, indice) => (
              <li key={getItemKey(item)} className={classeItem} style={estiloItem}>
                {renderItem(item, indice)}
              </li>
            ))}
            {Array.from({ length: loadingItems }, (_, indice) => (
              <li key={`carregando-${indice}`} aria-hidden className="px-4 py-3">
                {renderLoadingItem()}
              </li>
            ))}
          </ul>
        )}
        {children}
      </div>
    </div>
  )
}
