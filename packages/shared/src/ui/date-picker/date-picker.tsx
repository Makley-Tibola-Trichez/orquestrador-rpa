import { CalendarIcon } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../../lib/cn'
import { Button } from '../button/button'
import { Calendar } from '../calendar/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '../popover/popover'

// Date Picker do shadcn/ui: Button + Popover + Calendar. O botão mostra a data escolhida em DD/MM/AAAA.
// Controlado (`value`) ou não (`defaultValue`); undefined = sem data.

interface DatePickerProps extends Omit<
  React.ComponentProps<typeof Button>,
  'value' | 'defaultValue' | 'onChange'
> {
  /** Controlado: `Date` ou `null` (sem data). Deixe `undefined` para modo não controlado. */
  value?: Date | null
  defaultValue?: Date
  onValueChange?: (data: Date | undefined) => void
  /** Texto do botão quando não há data. */
  placeholder?: string
  /** Props extras do Calendar (ex.: `disabled`, `startMonth`, `endMonth`, `captionLayout`). */
  calendarProps?: Omit<React.ComponentProps<typeof Calendar>, 'mode' | 'selected' | 'onSelect'>
}

const formatar = (data: Date) =>
  data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })

function DatePicker({
  value,
  defaultValue,
  onValueChange,
  placeholder = 'Selecione uma data',
  calendarProps,
  className,
  ...props
}: DatePickerProps) {
  const [valorInterno, setValorInterno] = useState<Date | undefined>(defaultValue)
  const [aberto, setAberto] = useState(false)

  const atual = value === undefined ? valorInterno : (value ?? undefined)

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            data-empty={!atual}
            className={cn(
              'w-full justify-start font-normal data-[empty=true]:text-muted-foreground',
              className,
            )}
            {...props}
          />
        }
      >
        <CalendarIcon aria-hidden />
        {atual ? formatar(atual) : placeholder}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <Calendar
          {...calendarProps}
          mode="single"
          // Foco no dia selecionado ao abrir o popover: é o comportamento esperado de um seletor de data
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          selected={atual}
          defaultMonth={atual}
          onSelect={(data) => {
            setValorInterno(data)
            onValueChange?.(data)
            setAberto(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

export { DatePicker }
export type { DatePickerProps }
