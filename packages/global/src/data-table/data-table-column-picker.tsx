import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@repo/shared'
import { Columns3 } from 'lucide-react'
import type { DataTableColumnPickerProps } from './data-table.models'

/** Escolhe quais colunas aparecem na tabela (estado de visibilidade do TanStack Table). */
export const DataTableColumnPicker = <TData extends object>({
  table,
  labels = {},
}: DataTableColumnPickerProps<TData>) => (
  <DropdownMenu>
    <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
      <Columns3 aria-hidden />
      <span className="hidden lg:inline">Colunas</span>
    </DropdownMenuTrigger>
    <DropdownMenuContent className="w-48">
      {table
        .getAllLeafColumns()
        .filter((coluna) => coluna.getCanHide())
        .map((coluna) => (
          <DropdownMenuCheckboxItem
            key={coluna.id}
            checked={coluna.getIsVisible()}
            onCheckedChange={(marcado) => coluna.toggleVisibility(marcado)}
          >
            {labels[coluna.id] ?? coluna.id}
          </DropdownMenuCheckboxItem>
        ))}
    </DropdownMenuContent>
  </DropdownMenu>
)
