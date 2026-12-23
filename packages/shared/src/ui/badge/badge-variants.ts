import { cva } from 'class-variance-authority'

export const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center justify-center gap-1 px-2 py-0.5 text-xs font-bold whitespace-nowrap [&>svg]:size-3 [&>svg]:pointer-events-none',
  {
    variants: {
      variant: {
        default: 'rounded-full bg-primary text-primary-foreground',
        secondary: 'rounded-full bg-secondary text-secondary-foreground',
        muted: 'rounded-full bg-muted text-muted-foreground',
        outline: 'rounded-full border border-border text-foreground',
        rating: 'rounded-full bg-accent-yellow text-foreground',
        success: 'rounded-full bg-success-soft text-success',
        warning: 'rounded-full bg-warning-soft text-foreground',
        info: 'rounded-full bg-info-soft text-foreground',
        neutral: 'rounded-full bg-muted text-muted-foreground',
        count: 'min-w-5 rounded-full bg-primary px-1.5 text-primary-foreground',
        // Etiquetas retangulares do protótipo (.tag): cargo, situação, categoria
        tag: 'rounded-badge bg-primary-lightest font-semibold text-primary-darkest',
        tagMuted: 'rounded-badge bg-muted font-semibold text-gray-600',
        tagSuccess: 'rounded-badge bg-success-soft font-semibold text-success',
        tagWarning: 'rounded-badge bg-warning-soft font-semibold text-foreground',
        tagDestructive: 'rounded-badge bg-destructive-soft font-semibold text-destructive',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)
