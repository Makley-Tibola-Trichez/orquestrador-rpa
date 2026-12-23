import type { VariantProps } from 'class-variance-authority'
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'
import type * as React from 'react'
import { cn } from '../../lib/cn'
import { alertVariants } from './alert-variants'

// Extensão ao shadcn original: ícone automático por variante (Design.md §5.1 e §6:
// estado nunca depende só de cor).
const icones = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  destructive: CircleAlert,
} as const

function Alert({
  className,
  variant,
  children,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  const Icone = icones[variant ?? 'info']
  return (
    <div data-slot="alert" role="alert" className={cn(alertVariants({ variant }), className)} {...props}>
      <Icone aria-hidden />
      {children}
    </div>
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="alert-title" className={cn('col-start-2 font-semibold', className)} {...props} />
}

function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="alert-description" className={cn('col-start-2 text-gray-600', className)} {...props} />
  )
}

export { Alert, AlertDescription, AlertTitle }
