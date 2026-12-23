import { FormItem } from './form-item'
import type { FormInputProps } from './form.models'
import { useFormField } from './use-form-field'
import { Input } from '../ui/input/input'

/** FormInput ligado ao formulário (useFormContext + useController). */
export const FormInput = ({ name, label, helper, required, className, mask, ...props }: FormInputProps) => {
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
      <Input
        {...props}
        {...controlProps(Boolean(helper))}
        name={field.name}
        value={mask ? mask(String(field.value ?? '')) : (field.value ?? '')}
        onChange={(evento) => field.onChange(mask ? mask(evento.target.value) : evento)}
        onBlur={field.onBlur}
        ref={fieldRef}
      />
    </FormItem>
  )
}
