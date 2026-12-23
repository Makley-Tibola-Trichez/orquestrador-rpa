import { Button, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@repo/shared'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { useId } from 'react'
import type { PaginationControlsProps } from './pagination-controls.models'

const tamanhosPadrao = [10, 20, 30]

/** Controles de paginação compartilhados por DataTable e List (tamanho da página, páginas e setas). */
export const PaginationControls = ({
  pageIndex,
  pageCount,
  pageSize,
  pageSizeOptions = tamanhosPadrao,
  onPageChange,
  onPageSizeChange,
  summary,
}: PaginationControlsProps) => {
  const rotuloId = useId()
  const tamanhos = pageSizeOptions.map((valor) => ({ value: String(valor), label: String(valor) }))
  const temAnterior = pageIndex > 0
  const temProxima = pageIndex < pageCount - 1

  return (
    <div className="flex items-center justify-between gap-4 px-1">
      <p className="hidden flex-1 text-sm text-muted-foreground lg:block">{summary}</p>
      <div className="flex w-full items-center gap-6 lg:w-fit">
        <div className="hidden items-center gap-2 lg:flex">
          <Label id={rotuloId}>Linhas por página</Label>
          <Select
            items={tamanhos}
            value={String(pageSize)}
            onValueChange={(valor) => onPageSizeChange(Number(valor))}
          >
            <SelectTrigger aria-labelledby={rotuloId} className="h-9 w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {tamanhos.map((tamanho) => (
                <SelectItem key={tamanho.value} value={tamanho.value}>
                  {tamanho.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <p className="flex w-fit items-center justify-center text-sm font-semibold">
          Página {pageIndex + 1} de {Math.max(pageCount, 1)}
        </p>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Button
            variant="outline"
            size="icon"
            aria-label="Primeira página"
            className="hidden size-9 lg:flex"
            onClick={() => onPageChange(0)}
            disabled={!temAnterior}
          >
            <ChevronsLeft aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Página anterior"
            className="size-9"
            onClick={() => onPageChange(pageIndex - 1)}
            disabled={!temAnterior}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Próxima página"
            className="size-9"
            onClick={() => onPageChange(pageIndex + 1)}
            disabled={!temProxima}
          >
            <ChevronRight aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Última página"
            className="hidden size-9 lg:flex"
            onClick={() => onPageChange(pageCount - 1)}
            disabled={!temProxima}
          >
            <ChevronsRight aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  )
}
