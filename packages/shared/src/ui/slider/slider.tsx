import { Slider as SliderPrimitive } from '@base-ui/react/slider'
import { cn } from '../../lib/cn'

// Trilho h-1.5 gray-200, range primary, thumb size-5 com borda primary (Design.md §5.2).
function Slider({ className, ...props }: SliderPrimitive.Root.Props) {
  return (
    <SliderPrimitive.Root data-slot="slider" className={cn('w-full', className)} {...props}>
      <SliderPrimitive.Control className="flex h-5 w-full touch-none items-center select-none">
        <SliderPrimitive.Track className="h-1.5 w-full rounded-full bg-gray-200">
          <SliderPrimitive.Indicator className="rounded-full bg-primary" />
          <SliderPrimitive.Thumb className="size-5 rounded-full border-2 border-primary bg-background shadow-low outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40" />
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

export { Slider }
