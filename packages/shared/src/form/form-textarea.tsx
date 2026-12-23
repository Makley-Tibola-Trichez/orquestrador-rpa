import { FormItem } from './form-item'
import type { FormTextareaProps } from './form.models'
import { useFormField } from './use-form-field'
import { Textarea } from '../ui/textarea/textarea'

/** FormTextarea ligado ao formulário (useFormContext + useController). */
export const FormTextarea = ({ name, label, helper, required, className, ...props }: FormTextareaProps) => {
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
      <Textarea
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
