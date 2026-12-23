import type { ReactNode } from 'react'
import type { ColumnDef, ReactTable } from '@tanstack/react-table'
import type { dataTableFeatures } from './data-table-features'

export type DataTableInstance<TData extends object> = ReactTable<typeof dataTableFeatures, TData>

// `any` necessário: cada coluna tem um tipo de valor diferente e ColumnDef é invariante nele
// oxlint-disable-next-line typescript/no-explicit-any
export type DataTableColumns<TData extends object> = Array<ColumnDef<typeof dataTableFeatures, TData, any>>

export interface UseDataTableOptions<TData extends object> {
  data: TData[]
  columns: DataTableColumns<TData>
  getRowId: (row: TData) => string
  pageSize?: number
}

export interface DataTableProps<TData extends object> extends DataTableStickyOptions {
  table: DataTableInstance<TData>
  emptyMessage?: string
  /** Opções de linhas por página. Padrão: 10, 20 e 30. */
  pageSizeOptions?: number[]
}

export type DataTableStickyOptions = Pick<
  DataTableGridProps<object>,
  'stickyHeader' | 'stickyTop' | 'maxHeight'
>

export interface DataTablePaginationProps<TData extends object> {
  table: DataTableInstance<TData>
  pageSizeOptions?: number[]
}

export interface DataTableColumnPickerProps<TData extends object> {
  table: DataTableInstance<TData>
  /** Rótulos por id de coluna. Sem rótulo, mostra o próprio id. */
  labels?: Record<string, string>
}

export interface DataTableGridProps<TData extends object> {
  table: DataTableInstance<TData>
  emptyMessage?: string
  /** Quantidade de linhas de skeleton ao final (carregando mais dados). */
  loadingRows?: number
  /** Fixa o cabeçalho na rolagem da página. Desliga a rolagem horizontal da tabela. */
  stickyHeader?: boolean
  /** Distância do topo, em px, onde o cabeçalho gruda (ex.: altura de uma barra fixa). Padrão: 0. */
  stickyTop?: number
  /** Altura máxima (CSS, ex.: "24rem"): a tabela rola dentro de si e o cabeçalho fica fixo. */
  maxHeight?: string
  /** Renderizado dentro da borda, depois da tabela (ex.: sentinela do scroll infinito). */
  children?: ReactNode
}

export interface UseInfiniteDataTableOptions<TData extends object> {
  data: TData[]
  columns: DataTableColumns<TData>
  getRowId: (row: TData) => string
}

export interface InfiniteDataTableProps<TData extends object> extends DataTableStickyOptions {
  table: DataTableInstance<TData>
  /** Chamado quando o usuário se aproxima da última linha e ainda há dados. */
  onLoadMore: () => void
  hasNextPage: boolean
  isFetchingNextPage: boolean
  emptyMessage?: string
  /** Distância do fim, em px, que dispara a carga (também dentro de maxHeight). Padrão: 200. */
  loadMoreDistance?: number
}

export interface UseLoadMoreSentinelOptions {
  onReach: () => void
  enabled: boolean
}
