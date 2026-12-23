import { FormItem } from './form-item'
import type { FormSelectProps } from './form.models'
import { useFormField } from './use-form-field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select/select'

/** Select ligado ao formulário (useFormContext + useController). O valor do campo é o `value` da opção. */
export const FormSelect = ({
  name,
  label,
  helper,
  required,
  className,
  options,
  placeholder,
  disabled,
  startAdornment,
  endAdornment,
}: FormSelectProps) => {
  const { field, fieldRef, erro, ids, controlProps, obrigatorio } = useFormField(name, required)

  return (
    <FormItem
      label={label}
      helper={helper}
      error={erro}
      required={obrigatorio}
      className={className}
      ids={ids}
    >
      <Select
        items={options.map((opcao) => ({ value: opcao.value, label: opcao.label }))}
        name={field.name}
        value={field.value ?? null}
        onValueChange={(valor) => field.onChange(valor ?? '')}
        disabled={disabled}
      >
        <SelectTrigger
          {...controlProps(Boolean(helper))}
          onBlur={field.onBlur}
          ref={fieldRef}
          startAdornment={startAdornment}
          endAdornment={endAdornment}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((opcao) => (
            <SelectItem key={opcao.value} value={opcao.value} disabled={opcao.disabled}>
              {opcao.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormItem>
  )
}
