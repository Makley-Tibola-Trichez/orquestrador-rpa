import { DateRangePicker } from '../ui/date-range-picker/date-range-picker'
import { FormItem } from './form-item'
import type { FormDateRangePickerProps } from './form.models'
import { useFormField } from './use-form-field'

/**
 * DateRangePicker ligado ao formulário (useFormContext + useController).
 * O valor do campo é `{ from, to }` ou `null`.
 */
export const FormDateRangePicker = ({
  name,
  label,
  helper,
  required,
  className,
  ...props
}: FormDateRangePickerProps) => {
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
      <DateRangePicker
        {...props}
        {...controlProps(Boolean(helper))}
        value={field.value ?? null}
        onValueChange={(intervalo) => field.onChange(intervalo ?? null)}
        onBlur={field.onBlur}
        ref={fieldRef}
      />
    </FormItem>
  )
}
