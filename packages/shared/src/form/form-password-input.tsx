import { FormItem } from './form-item'
import type { FormPasswordInputProps } from './form.models'
import { useFormField } from './use-form-field'
import { PasswordInput } from '../ui/password-input/password-input'

/** FormPasswordInput ligado ao formulário (useFormContext + useController). */
export const FormPasswordInput = ({
  name,
  label,
  helper,
  required,
  className,
  ...props
}: FormPasswordInputProps) => {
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
      <PasswordInput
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
