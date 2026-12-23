import type { ReactNode } from 'react'

export interface ListViewProps<TItem> {
  items: readonly TItem[]
  /** Chave estável de cada item (id do registro). */
  getItemKey: (item: TItem) => string | number
  /** O conteúdo de cada item é definido por quem usa o componente. */
  renderItem: (item: TItem, index: number) => ReactNode
  emptyMessage?: string
  /** Quantidade de itens de carregamento ao final (buscando mais dados). */
  loadingItems?: number
  /** Conteúdo de um item de carregamento. Padrão: duas linhas de skeleton. */
  renderLoadingItem?: () => ReactNode
  /** Classes extras de cada `<li>` (o padrão é `px-4 py-3`). */
  itemClassName?: string
  /** Altura máxima (CSS, ex.: "24rem"): a lista rola dentro de si. */
  maxHeight?: string
  /**
   * Altura aproximada de um item, em px. Ativa `content-visibility: auto`: o navegador pula o
   * desenho dos itens fora da tela e mede cada um quando aparece. Sem dependência e sem medir à mão.
   */
  estimatedItemHeight?: number
  'aria-label'?: string
  /** Renderizado depois da lista, dentro da borda (ex.: sentinela do scroll infinito). */
  children?: ReactNode
}

export interface UsePaginatedListOptions<TItem> {
  items: readonly TItem[]
  pageSize?: number
}

export interface PaginatedList<TItem> {
  pageItems: readonly TItem[]
  pageIndex: number
  pageSize: number
  pageCount: number
  total: number
  setPageIndex: (pageIndex: number) => void
  setPageSize: (pageSize: number) => void
}

export interface ListProps<TItem> extends Omit<
  ListViewProps<TItem>,
  'items' | 'children' | 'loadingItems' | 'renderLoadingItem'
> {
  /** Estado da paginação, vindo de `usePaginatedList`. */
  list: PaginatedList<TItem>
  /** Opções de itens por página. Padrão: 10, 20 e 30. */
  pageSizeOptions?: number[]
}

export interface InfiniteListProps<TItem> extends Omit<ListViewProps<TItem>, 'children' | 'loadingItems'> {
  /** Chamado quando o usuário se aproxima do último item e ainda há dados. */
  onLoadMore: () => void
  hasNextPage: boolean
  isFetchingNextPage: boolean
  /** Distância do fim, em px, que dispara a carga. Padrão: 200. */
  loadMoreDistance?: number
}
