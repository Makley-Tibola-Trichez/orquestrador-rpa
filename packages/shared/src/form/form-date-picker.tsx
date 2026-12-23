import { DatePicker } from '../ui/date-picker/date-picker'
import { FormItem } from './form-item'
import type { FormDatePickerProps } from './form.models'
import { useFormField } from './use-form-field'

/** DatePicker ligado ao formulário (useFormContext + useController). O valor do campo é `Date` ou `null`. */
export const FormDatePicker = ({
  name,
  label,
  helper,
  required,
  className,
  ...props
}: FormDatePickerProps) => {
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
      <DatePicker
        {...props}
        {...controlProps(Boolean(helper))}
        value={field.value ?? null}
        onValueChange={(data) => field.onChange(data ?? null)}
        onBlur={field.onBlur}
        ref={fieldRef}
      />
    </FormItem>
  )
}
