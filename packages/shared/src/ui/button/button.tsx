import { Loader2 } from 'lucide-react'
import { cn } from '../../lib/cn'
import { buttonVariants } from './button-variants'
import type { ButtonProps } from './button.models'

export const Button = ({
  variant,
  size,
  shape,
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) => (
  <button
    {...props}
    type={type}
    disabled={disabled || loading}
    aria-busy={loading}
    className={cn(buttonVariants({ variant, size, shape, loading }), className)}
  >
    {loading ? <Loader2 className="animate-spin" aria-hidden /> : null}
    {children}
  </button>
)
