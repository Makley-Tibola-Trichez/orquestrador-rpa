import { FormItem } from './form-item'
import type { FormSwitchProps } from './form.models'
import { useFormField } from './use-form-field'
import { Switch } from '../ui/switch/switch'

/** Switch ligado ao formulário (useFormContext + useController). O valor do campo é boolean. */
export const FormSwitch = ({ name, label, helper, required, className, disabled }: FormSwitchProps) => {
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
      <Switch
        {...controlProps(Boolean(helper))}
        name={field.name}
        checked={Boolean(field.value)}
        onCheckedChange={(ligado) => field.onChange(ligado)}
        onBlur={field.onBlur}
        ref={fieldRef}
        disabled={disabled}
      />
    </FormItem>
  )
}
