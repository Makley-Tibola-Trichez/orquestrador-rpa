import {
  Alert,
  AlertDescription,
  Button,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@repo/shared'
import type { ReactNode } from 'react'

export interface Coluna<T> {
  titulo: string
  celula: (item: T) => ReactNode
  className?: string
}

interface TabelaProps<T> {
  consulta: { isPending: boolean; error: Error | null; refetch: () => unknown }
  itens: T[] | undefined
  colunas: Array<Coluna<T>>
  vazio: string
}

/** Tabela com os estados de carregando, erro e vazio já resolvidos. */
export const Tabela = <T extends { id: string }>({ consulta, itens, colunas, vazio }: TabelaProps<T>) => {
  if (consulta.isPending) return <Skeleton className="h-48 w-full rounded-card" />
  if (consulta.error && !itens)
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex items-center gap-4">
          {consulta.error.message}
          <Button variant="outline" size="sm" onClick={() => void consulta.refetch()}>
            Tentar de novo
          </Button>
        </AlertDescription>
      </Alert>
    )
  if (!itens?.length)
    return (
      <p className="rounded-card bg-card px-4 py-12 text-center text-muted-foreground shadow-low">{vazio}</p>
    )
  return (
    <section className="overflow-x-auto rounded-card bg-card px-4 py-2 shadow-low">
      <Table>
        <TableHeader>
          <TableRow>
            {colunas.map((coluna) => (
              <TableHead key={coluna.titulo} className={coluna.className}>
                {coluna.titulo}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {itens.map((item) => (
            <TableRow key={item.id}>
              {colunas.map((coluna) => (
                <TableCell key={coluna.titulo} className={coluna.className}>
                  {coluna.celula(item)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}
