import { Select as SelectPrimitive } from '@base-ui/react/select'
import { CheckIcon, ChevronDownIcon } from 'lucide-react'
import type * as React from 'react'
import { cn } from '../../lib/cn'

// Porte do shadcn/ui sobre Base UI. Trigger igual ao Input (Design.md §5.2).

const Select = SelectPrimitive.Root

function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      className={cn('truncate data-placeholder:text-muted-foreground', className)}
      {...props}
    />
  )
}

type SelectTriggerProps = SelectPrimitive.Trigger.Props & {
  /** Ícone ou elemento antes do valor escolhido. */
  startAdornment?: React.ReactNode
  /** Ícone ou elemento depois do valor escolhido, antes da seta. */
  endAdornment?: React.ReactNode
}

const estiloAdorno =
  'flex shrink-0 items-center text-muted-foreground [&_svg:not([class*="size-"])]:size-[18px]'

function SelectTrigger({ className, children, startAdornment, endAdornment, ...props }: SelectTriggerProps) {
  const temAdornos = Boolean(startAdornment || endAdornment)

  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(
        'flex h-11 w-full items-center justify-between gap-2 rounded-input border border-input bg-background px-3 text-sm text-foreground',
        'outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30',
        'aria-invalid:border-destructive data-disabled:cursor-not-allowed data-disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {startAdornment ? <span className={estiloAdorno}>{startAdornment}</span> : null}
      {temAdornos ? <span className="flex min-w-0 flex-1 items-center text-left">{children}</span> : children}
      {endAdornment ? <span className={estiloAdorno}>{endAdornment}</span> : null}
      <SelectPrimitive.Icon className="text-muted-foreground">
        <ChevronDownIcon className="size-[18px]" aria-hidden />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

function SelectContent({ className, children, ...props }: SelectPrimitive.Popup.Props) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner className="z-50" sideOffset={4} alignItemWithTrigger={false}>
        <SelectPrimitive.Popup
          data-slot="select-content"
          className={cn(
            'max-h-(--available-height) w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-menu bg-popover p-2 text-popover-foreground shadow-high outline-none',
            'transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0',
            className,
          )}
          {...props}
        >
          {children}
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

function SelectItem({ className, children, ...props }: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        'relative flex cursor-default items-center gap-2 rounded-menu-item py-2 pr-8 pl-3 text-sm outline-none select-none',
        'data-highlighted:bg-gray-50 data-disabled:pointer-events-none data-disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator className="absolute right-3 text-primary">
        <CheckIcon className="size-4" aria-hidden />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  )
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue }
