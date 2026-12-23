import {
  columnVisibilityFeature,
  createColumnHelper,
  createPaginatedRowModel,
  rowPaginationFeature,
  rowSelectionFeature,
  tableFeatures,
} from '@tanstack/react-table'

// Só o que a tabela usa entra no bundle: seleção, visibilidade de colunas e paginação no cliente
export const dataTableFeatures = tableFeatures({
  rowSelectionFeature,
  columnVisibilityFeature,
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
})

/** Helper tipado para declarar as colunas de um DataTable (declare fora do componente). */
export const createDataTableColumns = <TData extends object>() =>
  createColumnHelper<typeof dataTableFeatures, TData>()
