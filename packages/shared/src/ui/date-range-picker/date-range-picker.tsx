import { CalendarIcon } from 'lucide-react'
import { useState } from 'react'
import type { DateRange } from 'react-day-picker'
import { cn } from '../../lib/cn'
import { Button } from '../button/button'
import { Calendar } from '../calendar/calendar'
import type { CalendarProps } from '../calendar/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '../popover/popover'

// Date Range Picker do shadcn/ui: Button + Popover + Calendar `mode="range"` com dois meses.
// O botão mostra o intervalo em DD/MM/AAAA. Controlado (`value`) ou não (`defaultValue`).

interface DateRangePickerProps extends Omit<
  React.ComponentProps<typeof Button>,
  'value' | 'defaultValue' | 'onChange'
> {
  /** Controlado: intervalo ou `null` (sem período). Deixe `undefined` para modo não controlado. */
  value?: DateRange | null
  defaultValue?: DateRange
  onValueChange?: (intervalo: DateRange | undefined) => void
  /** Texto do botão quando não há intervalo. */
  placeholder?: string
  /** Meses mostrados lado a lado (em telas pequenas empilham). Padrão: 2. */
  numberOfMonths?: number
  /** Props extras do Calendar (ex.: `disabled`, `min`, `max`, `startMonth`, `endMonth`). */
  calendarProps?: Omit<Extract<CalendarProps, { mode: 'range' }>, 'mode' | 'selected' | 'onSelect'>
}

const formatar = (data: Date) =>
  data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })

const descrever = (intervalo: DateRange | undefined) => {
  if (!intervalo?.from) return undefined
  if (!intervalo.to) return formatar(intervalo.from)
  return `${formatar(intervalo.from)} - ${formatar(intervalo.to)}`
}

function DateRangePicker({
  value,
  defaultValue,
  onValueChange,
  placeholder = 'Selecione um período',
  numberOfMonths = 2,
  calendarProps,
  className,
  ...props
}: DateRangePickerProps) {
  const [valorInterno, setValorInterno] = useState<DateRange | undefined>(defaultValue)

  const atual = value === undefined ? valorInterno : (value ?? undefined)
  const texto = descrever(atual)

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            data-empty={!texto}
            className={cn(
              'w-full justify-start font-normal data-[empty=true]:text-muted-foreground',
              className,
            )}
            {...props}
          />
        }
      >
        <CalendarIcon aria-hidden />
        {texto ?? placeholder}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <Calendar
          {...calendarProps}
          mode="range"
          numberOfMonths={numberOfMonths}
          selected={atual}
          defaultMonth={atual?.from}
          onSelect={(intervalo) => {
            setValorInterno(intervalo)
            onValueChange?.(intervalo)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

export { DateRangePicker }
export type { DateRangePickerProps }
