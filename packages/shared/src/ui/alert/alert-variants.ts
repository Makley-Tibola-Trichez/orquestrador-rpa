import { cva } from 'class-variance-authority'

export const alertVariants = cva(
  'relative grid w-full grid-cols-[auto_1fr] items-start gap-x-3 gap-y-1 rounded-card p-3 text-[13px] [&>svg]:mt-0.5 [&>svg]:size-[18px]',
  {
    variants: {
      variant: {
        info: 'bg-secondary-soft text-foreground [&>svg]:text-foreground',
        success: 'bg-success-soft text-foreground [&>svg]:text-success',
        warning: 'bg-warning-soft text-foreground [&>svg]:text-warning',
        destructive: 'bg-destructive-soft text-foreground [&>svg]:text-destructive',
      },
    },
    defaultVariants: { variant: 'info' },
  },
)
