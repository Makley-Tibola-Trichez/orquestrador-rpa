import type { VariantProps } from 'class-variance-authority'
import { SearchIcon, XIcon } from 'lucide-react'
import * as React from 'react'
import { cn } from '../../lib/cn'
import {
  searchAdornmentClassName,
  searchClearButtonClassName,
  searchContainerVariants,
  searchInputClassName,
} from './search-input-variants'

// Extensão ao shadcn: campo de busca com ícone, botão de limpar e Esc para limpar.
// Variantes em search-input-variants.ts: `field` (padrão, igual ao Input) e `bar` (pill, busca principal).

interface SearchInputOwnProps extends VariantProps<typeof searchContainerVariants> {
  /** Chamado depois que o campo é limpo (botão ou Esc). */
  onClear?: () => void
  /** Ícone antes do texto. Padrão: lupa. */
  startAdornment?: React.ReactNode
  /** Ícone ou botão depois do texto, antes do botão de limpar. */
  endAdornment?: React.ReactNode
}

interface SearchInputProps
  extends SearchInputOwnProps, Omit<React.ComponentProps<'input'>, 'type' | keyof SearchInputOwnProps> {}

function SearchInput({
  className,
  variant,
  onClear,
  onChange,
  onKeyDown,
  startAdornment,
  endAdornment,
  ref,
  ...props
}: SearchInputProps) {
  const innerRef = React.useRef<HTMLInputElement>(null)
  const [temValorInterno, setTemValorInterno] = React.useState(Boolean(props.defaultValue))
  // Em modo controlado o valor vem de fora; senão, do que foi digitado
  const temValor = props.value === undefined ? temValorInterno : String(props.value).length > 0

  const setRefs = (node: HTMLInputElement | null) => {
    innerRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }

  const limpar = () => {
    const input = innerRef.current
    if (!input) return
    // Dispara onChange também em modo controlado
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, '')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.focus()
    onClear?.()
  }

  const mostrarLimpar = temValor && !props.disabled

  return (
    <div data-slot="search-input" className={cn(searchContainerVariants({ variant }), className)}>
      <span className={searchAdornmentClassName}>{startAdornment ?? <SearchIcon aria-hidden />}</span>
      <input
        {...props}
        ref={setRefs}
        type="search"
        className={searchInputClassName}
        onChange={(evento) => {
          setTemValorInterno(evento.target.value.length > 0)
          onChange?.(evento)
        }}
        onKeyDown={(evento) => {
          onKeyDown?.(evento)
          if (evento.key === 'Escape' && evento.currentTarget.value) {
            evento.preventDefault()
            limpar()
          }
        }}
      />
      {endAdornment ? <span className={searchAdornmentClassName}>{endAdornment}</span> : null}
      {mostrarLimpar && (
        <button
          type="button"
          aria-label="Limpar pesquisa"
          onClick={limpar}
          className={searchClearButtonClassName}
        >
          <XIcon className="size-4" aria-hidden />
        </button>
      )}
    </div>
  )
}

export { SearchInput }
export type { SearchInputProps }
