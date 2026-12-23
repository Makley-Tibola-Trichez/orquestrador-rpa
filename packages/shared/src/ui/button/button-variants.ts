import { cva } from 'class-variance-authority'

export const buttonVariants = cva(
  [
    'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors',
    'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40',
    'disabled:pointer-events-none disabled:opacity-50',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  ],
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground hover:bg-primary-dark active:bg-primary-darkest',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary-hover',
        // Outline lilás para ação de destaque secundária (ex.: "Adicionar produto")
        tertiary: 'border border-primary bg-background text-primary-dark hover:bg-primary-lightest',
        outline: 'border border-input bg-background text-foreground hover:bg-accent',
        ghost: 'text-foreground hover:bg-accent',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        // Destrutivo contornado do protótipo (.btn-danger): fundo branco, texto e borda vermelhos
        danger: 'border border-destructive bg-background text-destructive hover:bg-destructive-soft',
        link: 'text-primary-dark underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-9 px-3 text-sm',
        md: 'h-11 px-4 text-sm',
        lg: 'h-13 px-6 text-base',
        icon: 'size-11',
      },
      // Forma: `default` segue o raio de botão da marca; `round` é o pill (ex.: botão de ajuda)
      shape: {
        default: 'rounded-button',
        round: 'rounded-button-round',
      },
      loading: {
        true: 'cursor-progress',
        false: '',
      },
    },
    // Botão só com ícone é sempre redondo
    compoundVariants: [{ size: 'icon', className: 'rounded-button-round' }],
    defaultVariants: { variant: 'primary', size: 'md', shape: 'default', loading: false },
  },
)
