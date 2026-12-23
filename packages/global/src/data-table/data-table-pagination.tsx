import type { DataTablePaginationProps } from './data-table.models'
import { PaginationControls } from '../pagination-controls/pagination-controls'

export const DataTablePagination = <TData extends object>({
  table,
  pageSizeOptions,
}: DataTablePaginationProps<TData>) => {
  const { pageIndex, pageSize } = table.state.pagination
  const selecionadas = table.getSelectedRowModel().rows.length

  return (
    <PaginationControls
      pageIndex={pageIndex}
      pageCount={table.getPageCount()}
      pageSize={pageSize}
      pageSizeOptions={pageSizeOptions}
      onPageChange={(indice) => table.setPageIndex(indice)}
      onPageSizeChange={(tamanho) => table.setPageSize(tamanho)}
      summary={`${selecionadas} de ${table.getRowCount()} linha(s) selecionada(s).`}
    />
  )
}
