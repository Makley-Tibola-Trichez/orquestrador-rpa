import type * as React from 'react'
import { cn } from '../../lib/cn'
import { Input } from '../input/input'

// Time Picker do shadcn/ui: Input type="time" (seletor nativo do navegador), sem o ícone padrão do
// Chrome/Safari. O valor é a string "HH:mm" (24 h), ou "HH:mm:ss" com `step={1}`.

type TimePickerProps = Omit<React.ComponentProps<typeof Input>, 'type'>

function TimePicker({ className, step = 60, ...props }: TimePickerProps) {
  return (
    <Input
      type="time"
      step={step}
      className={cn(
        'appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none',
        className,
      )}
      {...props}
    />
  )
}

export { TimePicker }
export type { TimePickerProps }
