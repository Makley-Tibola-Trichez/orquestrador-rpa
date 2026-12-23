import { FormItem } from './form-item'
import type { FormCheckboxProps } from './form.models'
import { useFormField } from './use-form-field'
import { Checkbox } from '../ui/checkbox/checkbox'

/** Checkbox ligado ao formulário (useFormContext + useController). O valor do campo é boolean. */
export const FormCheckbox = ({ name, label, helper, required, className, disabled }: FormCheckboxProps) => {
  const { field, fieldRef, erro, ids, controlProps, obrigatorio } = useFormField(name, required)

  return (
    <FormItem
      label={label}
      helper={helper}
      error={erro}
      required={obrigatorio}
      className={className}
      ids={ids}
      layout="inline"
    >
      <Checkbox
        {...controlProps(Boolean(helper))}
        name={field.name}
        checked={Boolean(field.value)}
        onCheckedChange={(marcado) => field.onChange(marcado)}
        onBlur={field.onBlur}
        ref={fieldRef}
        disabled={disabled}
      />
    </FormItem>
  )
}
