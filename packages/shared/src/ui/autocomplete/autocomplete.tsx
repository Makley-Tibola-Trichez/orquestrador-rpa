import { Autocomplete as AutocompletePrimitive } from '@base-ui/react/autocomplete'
import { LoaderCircleIcon, SearchIcon, XIcon } from 'lucide-react'
import { useContext, useState } from 'react'
import { cn } from '../../lib/cn'
import { AutocompleteFocusContext } from './autocomplete-context'
import type { VariantProps } from 'class-variance-authority'
import {
  searchAdornmentClassName,
  searchClearButtonClassName,
  searchContainerVariants,
  searchInputClassName,
} from '../search-input/search-input-variants'

// Busca com sugestões em popover logo abaixo do campo (como o Autocomplete do MUI), sobre o Autocomplete do
// Base UI. O campo segue o SearchInput: variante `field` (padrão, igual ao Input) ou `bar` (pill). Filtra a lista conforme se digita;
// para busca no servidor passe `filteredItems` (e `items` fica só como referência de tipo).

type AutocompleteProps<ItemValue> = AutocompletePrimitive.Root.Props<ItemValue> & {
  /** Abre o popover assim que o campo recebe foco, sem precisar digitar. Padrão: true. */
  openOnFocus?: boolean
}

function Autocomplete<ItemValue>({
  openOnFocus = true,
  open,
  onOpenChange,
  ...props
}: AutocompleteProps<ItemValue>) {
  const [abertoInterno, setAbertoInterno] = useState(false)

  return (
    <AutocompleteFocusContext.Provider value={openOnFocus ? () => setAbertoInterno(true) : null}>
      <AutocompletePrimitive.Root
        // Cast: as sobrecargas do Root separam lista simples de grupos; em runtime aceita os dois
        {...(props as Omit<AutocompletePrimitive.Root.Props<ItemValue>, 'items'> & {
          items?: readonly ItemValue[]
        })}
        open={open ?? abertoInterno}
        onOpenChange={(proximo, detalhes) => {
          setAbertoInterno(proximo)
          onOpenChange?.(proximo, detalhes)
        }}
      />
    </AutocompleteFocusContext.Provider>
  )
}

/** Renderiza os itens de um grupo: use dentro de `AutocompleteGroup` com uma função de render. */
const AutocompleteCollection = AutocompletePrimitive.Collection

type AutocompleteInputProps = AutocompletePrimitive.Input.Props &
  VariantProps<typeof searchContainerVariants> & {
    /** Mostra um indicador de carregamento no lugar do botão de limpar (busca assíncrona). */
    loading?: boolean
    /** Ícone antes do texto. Padrão: lupa. */
    startAdornment?: React.ReactNode
    /** Ícone ou botão depois do texto, antes do botão de limpar. */
    endAdornment?: React.ReactNode
  }

function AutocompleteInput({
  className,
  variant,
  loading = false,
  startAdornment,
  endAdornment,
  onFocus,
  ...props
}: AutocompleteInputProps) {
  const abrirAoFocar = useContext(AutocompleteFocusContext)

  return (
    <AutocompletePrimitive.InputGroup
      data-slot="autocomplete-input-group"
      className={cn(searchContainerVariants({ variant }), className)}
    >
      <span className={searchAdornmentClassName}>{startAdornment ?? <SearchIcon aria-hidden />}</span>
      <AutocompletePrimitive.Input
        data-slot="autocomplete-input"
        className={searchInputClassName}
        onFocus={(evento) => {
          abrirAoFocar?.()
          onFocus?.(evento)
        }}
        {...props}
      />
      {endAdornment ? <span className={searchAdornmentClassName}>{endAdornment}</span> : null}
      {loading ? (
        <output aria-label="Buscando" className="flex shrink-0">
          <LoaderCircleIcon className="size-[18px] animate-spin text-muted-foreground" aria-hidden />
        </output>
      ) : (
        <AutocompletePrimitive.Clear
          data-slot="autocomplete-clear"
          aria-label="Limpar busca"
          className={searchClearButtonClassName}
        >
          <XIcon className="size-4" aria-hidden />
        </AutocompletePrimitive.Clear>
      )}
    </AutocompletePrimitive.InputGroup>
  )
}

type AutocompleteContentProps = AutocompletePrimitive.Popup.Props & {
  /** Texto quando nada corresponde à busca. */
  emptyMessage?: string
}

function AutocompleteContent({
  className,
  children,
  emptyMessage = 'Nenhum resultado encontrado.',
  ...props
}: AutocompleteContentProps) {
  return (
    <AutocompletePrimitive.Portal>
      <AutocompletePrimitive.Positioner className="z-50" sideOffset={6} align="start">
        <AutocompletePrimitive.Popup
          data-slot="autocomplete-content"
          className={cn(
            'max-h-[min(20rem,var(--available-height))] w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-menu bg-popover p-2 text-popover-foreground shadow-high outline-none',
            'transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0',
            className,
          )}
          {...props}
        >
          <AutocompletePrimitive.Empty className="px-3 py-3 text-sm text-muted-foreground empty:hidden">
            {emptyMessage}
          </AutocompletePrimitive.Empty>
          {children}
        </AutocompletePrimitive.Popup>
      </AutocompletePrimitive.Positioner>
    </AutocompletePrimitive.Portal>
  )
}

function AutocompleteList({ className, ...props }: AutocompletePrimitive.List.Props) {
  return (
    <AutocompletePrimitive.List
      data-slot="autocomplete-list"
      className={cn('flex flex-col gap-0.5 empty:hidden', className)}
      {...props}
    />
  )
}

function AutocompleteItem({ className, ...props }: AutocompletePrimitive.Item.Props) {
  return (
    <AutocompletePrimitive.Item
      data-slot="autocomplete-item"
      className={cn(
        'flex cursor-default items-center gap-2 rounded-menu-item px-3 py-2 text-sm outline-none select-none',
        'data-highlighted:bg-gray-50 data-disabled:pointer-events-none data-disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

function AutocompleteGroup({ className, ...props }: AutocompletePrimitive.Group.Props) {
  return (
    <AutocompletePrimitive.Group
      data-slot="autocomplete-group"
      className={cn('flex flex-col', className)}
      {...props}
    />
  )
}

function AutocompleteGroupLabel({ className, ...props }: AutocompletePrimitive.GroupLabel.Props) {
  return (
    <AutocompletePrimitive.GroupLabel
      data-slot="autocomplete-group-label"
      className={cn('px-3 py-2 text-xs font-semibold text-muted-foreground', className)}
      {...props}
    />
  )
}

function AutocompleteSeparator({ className, ...props }: AutocompletePrimitive.Separator.Props) {
  return (
    <AutocompletePrimitive.Separator
      data-slot="autocomplete-separator"
      className={cn('my-1 h-px bg-border', className)}
      {...props}
    />
  )
}

/** Região lida por leitores de tela (ex.: "3 resultados"). Visualmente oculta por padrão. */
function AutocompleteStatus({ className, ...props }: AutocompletePrimitive.Status.Props) {
  return (
    <AutocompletePrimitive.Status
      data-slot="autocomplete-status"
      className={cn('sr-only', className)}
      {...props}
    />
  )
}

export {
  Autocomplete,
  AutocompleteCollection,
  AutocompleteContent,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteSeparator,
  AutocompleteStatus,
}
export type { AutocompleteContentProps, AutocompleteInputProps, AutocompleteProps }
