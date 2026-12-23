import { useTable } from '@tanstack/react-table'
import { dataTableFeatures } from './data-table-features'
import type { UseDataTableOptions } from './data-table.models'

/** `data` e `columns` precisam de referência estável: a tabela volta à página 1 quando mudam. */
export const useDataTable = <TData extends object>({
  data,
  columns,
  getRowId,
  pageSize = 10,
}: UseDataTableOptions<TData>) =>
  useTable({
    features: dataTableFeatures,
    columns,
    data,
    getRowId,
    initialState: { pagination: { pageIndex: 0, pageSize } },
  })
