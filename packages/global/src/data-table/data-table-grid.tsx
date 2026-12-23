import { cn, Skeleton, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@repo/shared'
import type { DataTableGridProps } from './data-table.models'

/** Visual compartilhado por DataTable e InfiniteDataTable: borda, cabeçalho, linhas, vazio e skeleton. */
export const DataTableGrid = <TData extends object>({
  table,
  emptyMessage = 'Nenhum registro encontrado.',
  loadingRows = 0,
  stickyHeader = false,
  stickyTop = 0,
  maxHeight,
  children,
}: DataTableGridProps<TData>) => {
  const linhas = table.getRowModel().rows
  const colunasVisiveis = table.getVisibleLeafColumns()
  // maxHeight cria uma área de rolagem própria; sem ela, o cabeçalho gruda na rolagem da página
  const fixo = stickyHeader || maxHeight !== undefined

  return (
    <div className="overflow-clip rounded-card border border-border">
      <div
        // O Table do shared rola na horizontal e viraria o pai do sticky: aqui a rolagem fica por conta do wrapper
        className={cn(
          fixo && '[&_[data-slot=table-container]]:overflow-visible',
          maxHeight && 'overflow-auto',
        )}
        style={maxHeight ? { maxHeight } : undefined}
      >
        <Table>
          <TableHeader className="bg-muted">
            {table.getHeaderGroups().map((grupo) => (
              <TableRow key={grupo.id} className="hover:bg-muted">
                {grupo.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    className={cn('px-4', fixo && 'sticky z-10 bg-muted')}
                    style={fixo && !maxHeight ? { top: stickyTop } : fixo ? { top: 0 } : undefined}
                  >
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {linhas.length === 0 && loadingRows === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={colunasVisiveis.length}
                  className="h-24 text-center text-muted-foreground"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              linhas.map((linha) => (
                <TableRow
                  key={linha.id}
                  data-selecionada={linha.getIsSelected()}
                  className="data-[selecionada=true]:bg-primary-lightest/50"
                >
                  {linha.getVisibleCells().map((celula) => (
                    <TableCell key={celula.id} className="px-4 py-3">
                      <table.FlexRender cell={celula} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
            {Array.from({ length: loadingRows }, (_, indice) => (
              <TableRow key={`carregando-${indice}`} aria-hidden>
                {colunasVisiveis.map((coluna) => (
                  <TableCell key={coluna.id} className="px-4 py-3">
                    <Skeleton className="h-5 w-full max-w-32" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {children}
      </div>
    </div>
  )
}
