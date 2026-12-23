import { EyeIcon, EyeOffIcon } from 'lucide-react'
import { useState } from 'react'
import type * as React from 'react'
import { cn } from '../../lib/cn'
import { Input } from '../input/input'

// Extensão ao shadcn: Input de senha com botão no fim do campo para mostrar ou ocultar o que foi digitado.
// Aceita `startAdornment` e `endAdornment` como o Input; o botão do olho fica depois do `endAdornment`.

interface PasswordInputProps extends Omit<React.ComponentProps<typeof Input>, 'type'> {
  /** Texto acessível do botão quando a senha está oculta. */
  showLabel?: string
  /** Texto acessível do botão quando a senha está visível. */
  hideLabel?: string
}

function PasswordInput({
  showLabel = 'Mostrar senha',
  hideLabel = 'Ocultar senha',
  disabled,
  endAdornment,
  ...props
}: PasswordInputProps) {
  const [visivel, setVisivel] = useState(false)

  return (
    <Input
      {...props}
      type={visivel ? 'text' : 'password'}
      disabled={disabled}
      endAdornment={
        <>
          {endAdornment}
          <button
            type="button"
            aria-label={visivel ? hideLabel : showLabel}
            aria-pressed={visivel}
            disabled={disabled}
            onClick={() => setVisivel((atual) => !atual)}
            className={cn(
              'inline-flex size-6 items-center justify-center rounded-full text-muted-foreground outline-none',
              'hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50',
            )}
          >
            {visivel ? <EyeOffIcon aria-hidden /> : <EyeIcon aria-hidden />}
          </button>
        </>
      }
    />
  )
}

export { PasswordInput }
export type { PasswordInputProps }
