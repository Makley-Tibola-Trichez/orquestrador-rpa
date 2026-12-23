import { DataTableGrid } from './data-table-grid'
import { DataTablePagination } from './data-table-pagination'
import type { DataTableProps } from './data-table.models'

export const DataTable = <TData extends object>({
  table,
  emptyMessage,
  pageSizeOptions,
  ...fixacao
}: DataTableProps<TData>) => (
  <div className="flex flex-col gap-4">
    <DataTableGrid table={table} emptyMessage={emptyMessage} {...fixacao} />
    <DataTablePagination table={table} pageSizeOptions={pageSizeOptions} />
  </div>
)
