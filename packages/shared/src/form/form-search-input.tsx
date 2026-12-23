import { FormItem } from './form-item'
import type { FormSearchInputProps } from './form.models'
import { useFormField } from './use-form-field'
import { SearchInput } from '../ui/search-input/search-input'

/** SearchInput ligado ao formulário (useFormContext + useController). */
export const FormSearchInput = ({
  name,
  label,
  helper,
  required,
  className,
  onClear,
  ...props
}: FormSearchInputProps) => {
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
      <SearchInput
        {...props}
        {...controlProps(Boolean(helper))}
        name={field.name}
        value={field.value ?? ''}
        onChange={field.onChange}
        onBlur={field.onBlur}
        onClear={() => {
          field.onChange('')
          onClear?.()
        }}
        ref={fieldRef}
      />
    </FormItem>
  )
}
