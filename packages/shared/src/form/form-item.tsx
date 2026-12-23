import { cn } from '../lib/cn'
import { Label } from '../ui/label/label'
import type { FormItemProps } from './form.models'

/**
 * Estrutura de um campo: rótulo (com asterisco vermelho se obrigatório), controle, erro e helper.
 * Ordem: rótulo, controle, erro e ajuda, os dois em texto de 12px como no protótipo (.err e .hint).
 */
export const FormItem = ({
  label,
  helper,
  error,
  required,
  className,
  ids,
  layout = 'stacked',
  group = false,
  children,
}: FormItemProps) => {
  const asterisco = required ? (
    <span className="ml-1 text-destructive" aria-hidden>
      *
    </span>
  ) : null

  // Texto e asterisco num só bloco: quando o rótulo quebra linha, o asterisco acompanha o texto
  const textoRotulo = (
    <span>
      {label}
      {asterisco}
    </span>
  )

  const rotulo = label ? (
    group ? (
      <span id={ids.label} className="flex items-center gap-1 text-sm font-semibold text-gray-600">
        {textoRotulo}
      </span>
    ) : (
      <Label id={ids.label} htmlFor={ids.control} className="gap-1 font-semibold">
        {textoRotulo}
      </Label>
    )
  ) : null

  const mensagens = (
    <>
      {error ? (
        <p id={ids.message} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}
      {helper ? (
        <p id={ids.helper} className="text-xs text-muted-foreground">
          {helper}
        </p>
      ) : null}
    </>
  )

  if (layout === 'inline') {
    return (
      <div className={cn('flex flex-col gap-2', className)}>
        <div className="flex items-center gap-3">
          {children}
          {rotulo}
        </div>
        {mensagens}
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {rotulo}
      {children}
      {mensagens}
    </div>
  )
}
