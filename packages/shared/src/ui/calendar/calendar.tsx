import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { DayPicker } from 'react-day-picker'
import { ptBR } from 'react-day-picker/locale/pt-BR'
import { cn } from '../../lib/cn'
import { buttonVariants } from '../button/button-variants'

// Porte do Calendar do shadcn/ui (react-day-picker, sem o CSS padrão) com os tokens do design.
// Aceita todas as props do DayPicker: `mode="single" | "multiple" | "range"`, `disabled`, `defaultMonth`...

type CalendarProps = React.ComponentProps<typeof DayPicker>

type SetaProps = { orientation?: 'left' | 'right' | 'up' | 'down'; className?: string }

function SetaCalendario({ orientation, className }: SetaProps) {
  const Icone = orientation === 'left' ? ChevronLeftIcon : ChevronRightIcon
  return <Icone className={cn('size-[18px]', className)} aria-hidden />
}

const navegacao = cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-9')

function Calendar({ className, classNames, showOutsideDays = true, ...props }: CalendarProps) {
  return (
    <DayPicker
      locale={ptBR}
      weekStartsOn={0}
      showOutsideDays={showOutsideDays}
      className={cn('w-fit p-1', className)}
      classNames={{
        root: 'w-fit',
        months: 'relative flex flex-col gap-4 sm:flex-row',
        month: 'flex w-full flex-col gap-2',
        nav: 'absolute inset-x-0 top-0 flex w-full items-center justify-between',
        button_previous: navegacao,
        button_next: navegacao,
        month_caption: 'flex h-9 w-full items-center justify-center',
        caption_label: 'text-base font-bold capitalize text-foreground',
        dropdowns: 'flex items-center gap-2 text-base font-bold',
        month_grid: 'w-full border-collapse',
        weekdays: 'flex',
        weekday: 'flex-1 py-2 text-xs font-semibold text-muted-foreground capitalize',
        week: 'flex w-full',
        day: 'group/day relative size-10 p-0 text-center',
        day_button: cn(
          'flex size-10 items-center justify-center rounded-full text-sm font-medium text-foreground outline-none',
          'hover:bg-gray-100 focus-visible:ring-[3px] focus-visible:ring-ring/40',
        ),
        selected: '[&>button]:bg-primary [&>button]:text-primary-foreground [&>button:hover]:bg-primary-dark',
        today: '[&>button]:font-bold [&>button]:text-primary-dark [&>button]:ring-1 [&>button]:ring-primary',
        outside: '[&>button]:text-muted-foreground [&>button]:opacity-60',
        disabled: '[&>button]:pointer-events-none [&>button]:opacity-40',
        hidden: 'invisible',
        range_start: 'rounded-l-full bg-primary-lightest',
        range_middle:
          'bg-primary-lightest [&>button]:rounded-none [&>button]:bg-transparent! [&>button]:text-foreground!',
        range_end: 'rounded-r-full bg-primary-lightest',
        ...classNames,
      }}
      components={{ Chevron: SetaCalendario }}
      {...props}
    />
  )
}

export { Calendar }
export type { CalendarProps }
