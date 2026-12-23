import { cn } from '../lib/cn'
import { Label } from '../ui/label/label'
import { RadioGroup, RadioGroupItem } from '../ui/radio-group/radio-group'
import { FormItem } from './form-item'
import type { FormRadioGroupProps } from './form.models'
import { useFormField } from './use-form-field'

/** RadioGroup ligado ao formulário (useFormContext + useController). O valor do campo é o `value` da opção. */
export const FormRadioGroup = ({
  name,
  label,
  helper,
  required,
  className,
  options,
  disabled,
  orientation = 'vertical',
  variant = 'default',
}: FormRadioGroupProps) => {
  const { field, fieldRef, erro, ids, controlProps, obrigatorio } = useFormField(name, required)
  const { id: _id, ...acessibilidade } = controlProps(Boolean(helper))

  return (
    <FormItem
      label={label}
      helper={helper}
      error={erro}
      required={obrigatorio}
      className={className}
      ids={ids}
      group
    >
      <RadioGroup
        {...acessibilidade}
        aria-labelledby={label ? ids.label : undefined}
        ref={fieldRef}
        name={field.name}
        value={field.value ?? ''}
        onValueChange={(valor) => field.onChange(valor)}
        disabled={disabled}
        className={cn(
          orientation === 'horizontal' && 'flex flex-wrap gap-4',
          variant === 'card' && 'flex flex-col gap-2.5',
        )}
      >
        {variant === 'card'
          ? options.map((opcao) => (
              <label
                key={opcao.value}
                htmlFor={`${ids.control}-${opcao.value}`}
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-card border border-input p-3.5',
                  'has-data-checked:border-2 has-data-checked:border-primary has-data-checked:bg-secondary-soft has-data-checked:p-[13px]',
                )}
              >
                <RadioGroupItem
                  id={`${ids.control}-${opcao.value}`}
                  value={opcao.value}
                  disabled={opcao.disabled}
                  onBlur={field.onBlur}
                  className="mt-0.5"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">{opcao.label}</span>
                  {opcao.description ? (
                    <span className="text-[13px] text-muted-foreground">{opcao.description}</span>
                  ) : null}
                </span>
              </label>
            ))
          : null}
        {variant === 'card'
          ? null
          : options.map((opcao) => (
              <div key={opcao.value} className="flex items-center gap-2">
                <RadioGroupItem
                  id={`${ids.control}-${opcao.value}`}
                  value={opcao.value}
                  disabled={opcao.disabled}
                  onBlur={field.onBlur}
                />
                <Label htmlFor={`${ids.control}-${opcao.value}`} className="font-normal text-foreground">
                  {opcao.label}
                </Label>
              </div>
            ))}
      </RadioGroup>
    </FormItem>
  )
}
