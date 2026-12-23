import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@repo/shared'
import { EllipsisVertical } from 'lucide-react'
import type { RowActionsMenuProps } from './row-actions-menu.models'

/**
 * Menu de ações de uma linha de tabela. Os itens são `DropdownMenuItem` passados como filhos:
 * seguras primeiro, reversíveis no meio e a destrutiva por último, depois de um separador.
 */
export const RowActionsMenu = ({ label = 'Ações', children }: RowActionsMenuProps) => (
  <DropdownMenu>
    <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={label} />}>
      <EllipsisVertical aria-hidden />
    </DropdownMenuTrigger>
    <DropdownMenuContent>{children}</DropdownMenuContent>
  </DropdownMenu>
)
