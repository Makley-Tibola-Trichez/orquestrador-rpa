import { cva } from 'class-variance-authority'

// Mesma linguagem dos FilterChips do Design.md §5.3: pill com borda; ativo em primary-lightest.
export const toggleVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 rounded-button-round border border-input bg-background px-3 text-sm font-semibold whitespace-nowrap text-foreground transition-colors',
    'outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/40',
    'data-pressed:border-primary data-pressed:bg-primary-lightest data-pressed:text-primary-darkest',
    "data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      size: {
        sm: 'h-8',
        md: 'h-9',
        lg: 'h-11 px-4',
      },
    },
    defaultVariants: { size: 'md' },
  },
)
