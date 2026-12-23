import { cva } from 'class-variance-authority'

// bar:   pill, fundo muted, sem borda (busca principal da tela).
// field: mesmo visual do Input (raio 8, borda), com ícone. É o padrão: busca dentro de barras de filtro.

/**
 * Moldura do campo de busca (SearchInput e Autocomplete): o texto, os ícones e o botão de limpar
 * ficam dentro dela, lado a lado, e o foco aparece na moldura inteira.
 */
export const searchContainerVariants = cva(
  [
    'relative flex h-11 w-full min-w-0 items-center gap-2 text-sm text-foreground',
    'data-disabled:cursor-not-allowed data-disabled:opacity-50 has-disabled:cursor-not-allowed has-disabled:opacity-50',
  ],
  {
    variants: {
      variant: {
        bar: 'rounded-full bg-muted px-4 transition-[box-shadow] hover:shadow-medium focus-within:ring-[3px] focus-within:ring-ring/30',
        field:
          'rounded-input border border-input bg-background px-3 transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30 has-aria-invalid:border-destructive has-aria-invalid:ring-destructive/20',
      },
    },
    defaultVariants: { variant: 'field' },
  },
)

/** Ícone ou botão dentro da moldura (antes ou depois do texto). */
export const searchAdornmentClassName =
  'flex shrink-0 items-center text-muted-foreground [&_svg:not([class*="size-"])]:size-[18px]'

/** Classes do `<input>` transparente dentro da moldura. */
export const searchInputClassName =
  'h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed [&::-webkit-search-cancel-button]:hidden'

/** Botão de limpar (X) do campo de busca. */
export const searchClearButtonClassName =
  'inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/30'
