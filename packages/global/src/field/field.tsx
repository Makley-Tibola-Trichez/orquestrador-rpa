import { Label } from '@repo/shared'
import { fieldVariants } from './field-variants'
import type { FieldProps } from './field.models'

/**
 * Label fixa acima do campo + mensagem de erro (Design.md §6). Visual apenas: os campos ligados
 * ao react-hook-form ficam em @repo/shared/form quando forem criados.
 */
export const Field = ({ label, htmlFor, required, error, span, children }: FieldProps) => (
  <div className={fieldVariants({ span })}>
    <Label htmlFor={htmlFor}>
      <span>
        {label}
        {required ? (
          <span className="ml-0.5 text-destructive" aria-hidden>
            *
          </span>
        ) : null}
      </span>
    </Label>
    {children}
    {error ? (
      <p id={`${htmlFor}-erro`} className="text-xs text-destructive">
        {error}
      </p>
    ) : null}
  </div>
)
