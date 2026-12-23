import type * as React from 'react'
import type { ReactNode } from 'react'
import type {
  DefaultValues,
  FieldValues,
  Mode,
  SubmitErrorHandler,
  SubmitHandler,
  UseFormReturn,
} from 'react-hook-form'
import type { z } from 'zod'
import type { AutocompleteInputProps } from '../ui/autocomplete/autocomplete'
import type { DatePickerProps } from '../ui/date-picker/date-picker'
import type { DateRangePickerProps } from '../ui/date-range-picker/date-range-picker'
import type { InputProps } from '../ui/input/input'
import type { PasswordInputProps } from '../ui/password-input/password-input'
import type { SearchInputProps } from '../ui/search-input/search-input'
import type { TimePickerProps } from '../ui/time-picker/time-picker'

export interface FormProps<TInput extends FieldValues, TOutput> {
  /** Instância do react-hook-form (de `useZodForm` ou `useForm`). */
  form: UseFormReturn<TInput, unknown, TOutput>
  /** Chamado só quando os dados passam na validação, já convertidos pelo schema. */
  onSubmit: SubmitHandler<TOutput>
  onInvalid?: SubmitErrorHandler<TInput>
  className?: string
  children: ReactNode
}

export interface UseZodFormOptions<TSchema extends z.ZodType<FieldValues, FieldValues>> {
  schema: TSchema
  defaultValues?: DefaultValues<z.input<TSchema>>
  /** Quando validar. Padrão: `onTouched` (ao sair do campo e depois a cada alteração). */
  mode?: Mode
}

/** Props comuns de todos os campos de formulário. */
export interface FormFieldProps {
  /** Nome do campo no formulário (a chave do schema). */
  name: string
  label?: ReactNode
  /**
   * Instrução curta abaixo do campo (e abaixo do erro), exibida como alert informativo.
   * Aceita qualquer conteúdo: texto, links, listas.
   */
  helper?: ReactNode
  /**
   * Campo obrigatório: registra a regra `required` do react-hook-form (`true` usa a mensagem padrão; uma
   * string usa a mensagem dada) e mostra o asterisco vermelho depois do rótulo.
   * Com `useZodForm` a validação em si vem do schema; a regra serve de sinal para o asterisco.
   */
  required?: boolean | string
  /** Classe do bloco inteiro (rótulo, campo e mensagens). */
  className?: string
}

export interface FormItemProps {
  label?: ReactNode
  helper?: ReactNode
  error?: string
  required?: boolean
  className?: string
  ids: FormFieldIds
  /** `inline`: controle e rótulo lado a lado (checkbox, switch). */
  layout?: 'stacked' | 'inline'
  /** Rótulo de um grupo de controles (radio): vira texto, sem `for`. */
  group?: boolean
  children: ReactNode
}

export interface FormFieldIds {
  control: string
  label: string
  helper: string
  message: string
}

/** Props do campo ligado ao formulário: as do componente de UI, sem as que o formulário controla. */
type Controlled = 'name' | 'value' | 'defaultValue' | 'onChange' | 'onBlur' | 'id' | 'required' | 'ref'
type FieldProps<T> = Omit<T, Controlled | keyof FormFieldProps> & FormFieldProps

export type FormInputProps = FieldProps<InputProps> & {
  /** Máscara aplicada ao digitar e ao exibir o valor (ex.: mascararCpf de @repo/models). */
  mask?: (valor: string) => string
}
export type FormPasswordInputProps = FieldProps<PasswordInputProps>
export type FormSearchInputProps = FieldProps<SearchInputProps>
export type FormTextareaProps = FieldProps<React.ComponentProps<'textarea'>>
export type FormTimePickerProps = FieldProps<TimePickerProps>

export interface FormOption {
  value: string
  label: string
  disabled?: boolean
  /** Texto de apoio da opção (aparece na variante `card` do FormRadioGroup). */
  description?: string
}

export type FormSelectProps = FormFieldProps & {
  options: readonly FormOption[]
  placeholder?: string
  disabled?: boolean
  /** Ícone antes do valor escolhido. */
  startAdornment?: ReactNode
  /** Ícone depois do valor escolhido, antes da seta. */
  endAdornment?: ReactNode
}

export type FormAutocompleteProps = FormFieldProps &
  Pick<AutocompleteInputProps, 'placeholder' | 'startAdornment' | 'endAdornment' | 'loading' | 'variant'> & {
    /** Opções (texto). O valor do campo é o texto da opção escolhida (ou o digitado). */
    items: readonly string[]
    /** Busca no servidor: lista já filtrada; desliga o filtro local. */
    filteredItems?: readonly string[]
    emptyMessage?: string
    disabled?: boolean
  }

export type FormCheckboxProps = FormFieldProps & { disabled?: boolean }
export type FormSwitchProps = FormFieldProps & { disabled?: boolean }

export type FormRadioGroupProps = FormFieldProps & {
  options: readonly FormOption[]
  disabled?: boolean
  /** Disposição das opções. Padrão: vertical. */
  orientation?: 'vertical' | 'horizontal'
  /** `card`: cada opção num cartão com título e descrição, o escolhido em destaque (.opt do protótipo). */
  variant?: 'default' | 'card'
}

export type FormDatePickerProps = FormFieldProps &
  Pick<DatePickerProps, 'placeholder' | 'calendarProps' | 'disabled'>
export type FormDateRangePickerProps = FormFieldProps &
  Pick<DateRangePickerProps, 'placeholder' | 'calendarProps' | 'numberOfMonths' | 'disabled'>
