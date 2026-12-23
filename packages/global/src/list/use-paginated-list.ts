import { useState } from 'react'
import type { PaginatedList, UsePaginatedListOptions } from './list.models'

/** Paginação no cliente para List: recebe todos os itens e entrega só os da página atual. */
export const usePaginatedList = <TItem>({
  items,
  pageSize: tamanhoInicial = 10,
}: UsePaginatedListOptions<TItem>): PaginatedList<TItem> => {
  const [pageIndexSolicitado, setPageIndex] = useState(0)
  const [pageSize, setPageSizeInterno] = useState(tamanhoInicial)

  const pageCount = Math.max(Math.ceil(items.length / pageSize), 1)
  // Se a lista encolher (filtro, exclusão), a página atual acompanha em vez de ficar vazia
  const pageIndex = Math.min(pageIndexSolicitado, pageCount - 1)

  return {
    pageItems: items.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
    pageIndex,
    pageSize,
    pageCount,
    total: items.length,
    setPageIndex: (indice) => setPageIndex(Math.min(Math.max(indice, 0), pageCount - 1)),
    setPageSize: (tamanho) => {
      setPageSizeInterno(tamanho)
      setPageIndex(0)
    },
  }
}
