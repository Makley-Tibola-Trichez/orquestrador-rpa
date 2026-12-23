import { Switch as SwitchPrimitive } from '@base-ui/react/switch'
import { cn } from '../../lib/cn'

function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'peer inline-flex h-[26px] w-11 shrink-0 items-center rounded-full bg-gray-400 p-[3px] transition-colors',
        'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40',
        'data-checked:bg-primary data-disabled:cursor-not-allowed data-disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="block size-5 rounded-full bg-background shadow-low transition-transform data-checked:translate-x-[18px]"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
