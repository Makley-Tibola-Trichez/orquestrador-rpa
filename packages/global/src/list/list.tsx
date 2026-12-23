import { ListView } from './list-view'
import type { ListProps } from './list.models'
import { PaginationControls } from '../pagination-controls/pagination-controls'

/** Lista paginada no cliente. O conteúdo de cada item vem de `renderItem`. */
export const List = <TItem,>({ list, pageSizeOptions, ...visual }: ListProps<TItem>) => (
  <div className="flex flex-col gap-4">
    <ListView {...visual} items={list.pageItems} />
    <PaginationControls
      pageIndex={list.pageIndex}
      pageCount={list.pageCount}
      pageSize={list.pageSize}
      pageSizeOptions={pageSizeOptions}
      onPageChange={list.setPageIndex}
      onPageSizeChange={list.setPageSize}
      summary={`${list.total} item(ns)`}
    />
  </div>
)
