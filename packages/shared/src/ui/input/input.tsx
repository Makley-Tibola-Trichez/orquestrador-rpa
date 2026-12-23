import type * as React from 'react'
import { cn } from '../../lib/cn'

// Porte do shadcn/ui: mantém o formato original do registry (function) para facilitar atualizações.
// Extensão: `startAdornment` e `endAdornment` (ícone ou botão antes e depois do texto). Sem adornos,
// continua sendo só o `<input>`.

const estiloAdorno =
  'flex shrink-0 items-center text-muted-foreground [&_svg:not([class*="size-"])]:size-[18px]'

interface InputProps extends React.ComponentProps<'input'> {
  /** Ícone ou elemento antes do texto digitado. */
  startAdornment?: React.ReactNode
  /** Ícone ou elemento depois do texto digitado (pode ser um botão). */
  endAdornment?: React.ReactNode
}

function Input({ className, type, startAdornment, endAdornment, ...props }: InputProps) {
  if (!startAdornment && !endAdornment) {
    return (
      <input
        type={type}
        data-slot="input"
        className={cn(
          'h-11 w-full min-w-0 rounded-input border border-input bg-background px-3 text-sm text-foreground transition-[color,box-shadow]',
          'placeholder:text-muted-foreground',
          'outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30',
          'aria-invalid:border-destructive aria-invalid:ring-destructive/20',
          'disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground',
          'file:border-0 file:bg-transparent file:text-sm file:font-medium',
          className,
        )}
        {...props}
      />
    )
  }

  // Com adornos, a moldura passa para o contêiner e o `<input>` fica transparente dentro dele.
  // `className` vai para a moldura, para que largura e margem continuem valendo.
  return (
    <div
      data-slot="input-shell"
      className={cn(
        'flex h-11 w-full min-w-0 items-center gap-2 rounded-input border border-input bg-background px-3 text-sm text-foreground transition-[color,box-shadow]',
        'focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30',
        'has-aria-invalid:border-destructive has-aria-invalid:ring-destructive/20',
        'has-disabled:cursor-not-allowed has-disabled:bg-muted has-disabled:text-muted-foreground',
        className,
      )}
    >
      {startAdornment ? <span className={estiloAdorno}>{startAdornment}</span> : null}
      <input
        type={type}
        data-slot="input"
        className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
        {...props}
      />
      {endAdornment ? <span className={estiloAdorno}>{endAdornment}</span> : null}
    </div>
  )
}

export { Input }
export type { InputProps }
