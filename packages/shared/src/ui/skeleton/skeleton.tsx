import type * as React from 'react'
import { cn } from '../../lib/cn'

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn('rounded-input bg-border motion-safe:animate-pulse', className)}
      {...props}
    />
  )
}

export { Skeleton }
