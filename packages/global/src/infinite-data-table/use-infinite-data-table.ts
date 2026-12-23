import { useTable } from '@tanstack/react-table'
import { dataTableFeatures } from '../data-table/data-table-features'
import type { UseInfiniteDataTableOptions } from '../data-table/data-table.models'

/**
 * Mesmas features e colunas do DataTable, mas sem paginar: as linhas já carregadas aparecem todas
 * e a página seguinte é pedida pelo InfiniteDataTable. `data` precisa de referência estável.
 */
export const useInfiniteDataTable = <TData extends object>({
  data,
  columns,
  getRowId,
}: UseInfiniteDataTableOptions<TData>) =>
  useTable({
    features: dataTableFeatures,
    columns,
    data,
    getRowId,
    manualPagination: true,
  })
