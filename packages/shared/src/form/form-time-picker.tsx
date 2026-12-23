import { FormItem } from './form-item'
import type { FormTimePickerProps } from './form.models'
import { useFormField } from './use-form-field'
import { TimePicker } from '../ui/time-picker/time-picker'

/** FormTimePicker ligado ao formulário (useFormContext + useController). */
export const FormTimePicker = ({
  name,
  label,
  helper,
  required,
  className,
  ...props
}: FormTimePickerProps) => {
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
      <TimePicker
        {...props}
        {...controlProps(Boolean(helper))}
        name={field.name}
        value={field.value ?? ''}
        onChange={field.onChange}
        onBlur={field.onBlur}
        ref={fieldRef}
      />
    </FormItem>
  )
}
