import type { ReactNode } from 'react'

export interface PaginationControlsProps {
  pageIndex: number
  pageCount: number
  pageSize: number
  /** Opções de itens por página. Padrão: 10, 20 e 30. */
  pageSizeOptions?: number[]
  onPageChange: (pageIndex: number) => void
  onPageSizeChange: (pageSize: number) => void
  /** Texto à esquerda (ex.: "2 de 36 linha(s) selecionada(s)."). Aparece só em telas largas. */
  summary?: ReactNode
}
