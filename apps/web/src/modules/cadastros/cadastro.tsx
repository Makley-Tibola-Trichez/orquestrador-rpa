import { RowActionsMenu } from '@repo/global'
import { Button, DropdownMenuItem, DropdownMenuSeparator } from '@repo/shared'
import type { UseQueryResult } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Excluir } from '~/components/excluir'
import { type Coluna, Tabela } from '~/components/tabela'

interface CadastroProps<T> {
  titulo: string
  recurso: string
  rotuloNovo: string
  consulta: UseQueryResult<T[]>
  colunas: Array<Coluna<T>>
  vazio: string
  podeExcluir?: boolean
  /** Dialog de criação (sem item) ou de edição. */
  dialogo: (item: T | undefined, fechar: () => void) => ReactNode
}

/** Lista com criar, editar e excluir. Usada por todos os cadastros simples. */
export const Cadastro = <T extends { id: string; nome: string }>({
  titulo,
  recurso,
  rotuloNovo,
  consulta,
  colunas,
  vazio,
  podeExcluir = true,
  dialogo,
}: CadastroProps<T>) => {
  const [editando, setEditando] = useState<{ item?: T }>()
  const [excluindo, setExcluindo] = useState<T>()
  const acoes: Coluna<T> = {
    titulo: 'Ações',
    className: 'text-right',
    celula: (item) => (
      <RowActionsMenu label={`Ações de ${item.nome}`}>
        <DropdownMenuItem onClick={() => setEditando({ item })}>Editar</DropdownMenuItem>
        {podeExcluir ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setExcluindo(item)}>Excluir</DropdownMenuItem>
          </>
        ) : null}
      </RowActionsMenu>
    ),
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-bold">{titulo}</h2>
        <Button onClick={() => setEditando({})}>
          <Plus aria-hidden /> {rotuloNovo}
        </Button>
      </div>
      <Tabela consulta={consulta} itens={consulta.data} colunas={[...colunas, acoes]} vazio={vazio} />
      {editando ? dialogo(editando.item, () => setEditando(undefined)) : null}
      {excluindo ? (
        <Excluir recurso={recurso} item={excluindo} fechar={() => setExcluindo(undefined)} />
      ) : null}
    </section>
  )
}
