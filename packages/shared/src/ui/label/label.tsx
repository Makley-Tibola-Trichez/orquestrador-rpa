import type * as React from 'react'
import { cn } from '../../lib/cn'

function Label({ className, ...props }: React.ComponentProps<'label'>) {
  return (
    // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- o consumidor associa via htmlFor
    <label
      data-slot="label"
      className={cn(
        'flex items-center gap-2 text-sm leading-none font-semibold text-gray-600 select-none peer-disabled:cursor-not-allowed peer-disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export { Label }
