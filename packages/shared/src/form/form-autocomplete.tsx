import { FormItem } from './form-item'
import type { FormAutocompleteProps } from './form.models'
import { useFormField } from './use-form-field'
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from '../ui/autocomplete/autocomplete'

/**
 * Autocomplete ligado ao formulário (useFormContext + useController). O valor do campo é o texto
 * (escolhido na lista ou digitado).
 */
export const FormAutocomplete = ({
  name,
  label,
  helper,
  required,
  className,
  items,
  filteredItems,
  emptyMessage,
  disabled,
  placeholder,
  startAdornment,
  endAdornment,
  loading,
  variant,
}: FormAutocompleteProps) => {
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
      <Autocomplete
        items={items}
        filteredItems={filteredItems}
        filter={filteredItems ? null : undefined}
        name={field.name}
        value={field.value ?? ''}
        onValueChange={(texto) => field.onChange(texto)}
        disabled={disabled}
      >
        <AutocompleteInput
          {...controlProps(Boolean(helper))}
          onBlur={field.onBlur}
          ref={fieldRef}
          placeholder={placeholder}
          startAdornment={startAdornment}
          endAdornment={endAdornment}
          loading={loading}
          variant={variant}
        />
        <AutocompleteContent emptyMessage={emptyMessage}>
          <AutocompleteList>
            {(item: string) => (
              <AutocompleteItem key={item} value={item}>
                {item}
              </AutocompleteItem>
            )}
          </AutocompleteList>
        </AutocompleteContent>
      </Autocomplete>
    </FormItem>
  )
}
