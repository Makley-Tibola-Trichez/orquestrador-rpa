import { Toggle as TogglePrimitive } from '@base-ui/react/toggle'
import type { VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/cn'
import { toggleVariants } from './toggle-variants'

function Toggle({ className, size, ...props }: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return <TogglePrimitive data-slot="toggle" className={cn(toggleVariants({ size }), className)} {...props} />
}

export { Toggle }
