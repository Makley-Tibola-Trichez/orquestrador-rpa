import { Tabs as TabsPrimitive } from '@base-ui/react/tabs'
import { cn } from '../../lib/cn'

// Tabs segmentadas em pill (Design.md §5.1): trilho h 44, aba h 36.
// Extensão ao shadcn: variant="line" no TabsList dá as abas sublinhadas do protótipo (.tabs),
// usadas em seções de uma página (ex.: ficha da cliente).

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn('flex flex-col gap-4', className)} {...props} />
}

function TabsList({
  className,
  variant = 'pill',
  ...props
}: TabsPrimitive.List.Props & { variant?: 'pill' | 'line' }) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(
        'group/tabs-list',
        variant === 'pill' && 'inline-flex h-11 w-fit items-center gap-1 rounded-full bg-muted p-1',
        variant === 'line' && 'flex flex-wrap gap-5 border-b border-border',
        className,
      )}
      {...props}
    />
  )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        'inline-flex items-center justify-center gap-2 text-sm whitespace-nowrap transition-colors',
        'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 data-disabled:opacity-50',
        // Pill
        'group-data-[variant=pill]/tabs-list:h-9 group-data-[variant=pill]/tabs-list:rounded-full group-data-[variant=pill]/tabs-list:px-4',
        'group-data-[variant=pill]/tabs-list:font-semibold group-data-[variant=pill]/tabs-list:text-muted-foreground',
        'group-data-[variant=pill]/tabs-list:hover:text-foreground group-data-[variant=pill]/tabs-list:data-active:bg-background',
        'group-data-[variant=pill]/tabs-list:data-active:text-foreground group-data-[variant=pill]/tabs-list:data-active:shadow-low',
        // Line
        'group-data-[variant=line]/tabs-list:-mb-px group-data-[variant=line]/tabs-list:min-h-11 group-data-[variant=line]/tabs-list:px-1',
        'group-data-[variant=line]/tabs-list:border-b-[3px] group-data-[variant=line]/tabs-list:border-transparent',
        'group-data-[variant=line]/tabs-list:font-medium group-data-[variant=line]/tabs-list:text-gray-600',
        'group-data-[variant=line]/tabs-list:data-active:border-primary group-data-[variant=line]/tabs-list:data-active:font-semibold',
        'group-data-[variant=line]/tabs-list:data-active:text-primary-darkest',
        className,
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return <TabsPrimitive.Panel data-slot="tabs-content" className={cn('outline-none', className)} {...props} />
}

export { Tabs, TabsContent, TabsList, TabsTrigger }
