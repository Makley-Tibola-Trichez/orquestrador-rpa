/* oxlint-disable jsx-a11y/prefer-tag-over-role -- <fieldset> traria semântica de formulário; o shadcn usa role="group" */
import type * as React from 'react'
import { cn } from '../../lib/cn'

// Porte do shadcn/ui (ButtonGroup): junta botões vizinhos, como no botão dividido
// "Salvar em rascunho" + menu. Os raios internos são zerados aqui, não em quem usa.
function ButtonGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      role="group"
      data-slot="button-group"
      className={cn(
        'flex w-fit items-stretch',
        '[&>*:not(:first-child)]:rounded-l-none [&>*:not(:last-child)]:rounded-r-none',
        '[&>*:not(:first-child)]:border-l [&>*:not(:first-child)]:border-l-black/10',
        className,
      )}
      {...props}
    />
  )
}

export { ButtonGroup }
