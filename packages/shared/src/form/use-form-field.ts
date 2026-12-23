import { useId } from 'react'
import { useController, useFormContext } from 'react-hook-form'
import type { FormFieldIds } from './form.models'

const MENSAGEM_OBRIGATORIO = 'Campo obrigatório'

/**
 * Liga um campo ao formulário: pega o `control` do contexto (useFormContext) e controla o valor,
 * o foco e o erro (useController). Devolve também os ids e props de acessibilidade do controle.
 * `required` registra a regra `required` do react-hook-form.
 */
export const useFormField = (name: string, required?: boolean | string) => {
  const { control } = useFormContext()
  const { field, fieldState } = useController({
    name,
    control,
    rules: required
      ? { required: typeof required === 'string' ? required : MENSAGEM_OBRIGATORIO }
      : undefined,
  })
  const base = useId()

  const ids: FormFieldIds = {
    control: `${base}-controle`,
    label: `${base}-rotulo`,
    helper: `${base}-ajuda`,
    message: `${base}-mensagem`,
  }
  const erro = fieldState.error?.message

  /** Props de acessibilidade para colocar no controle. `ajuda`: o campo tem helper. */
  const controlProps = (ajuda: boolean) => {
    const descritores = [erro ? ids.message : undefined, ajuda ? ids.helper : undefined]
      .filter(Boolean)
      .join(' ')
    return {
      id: ids.control,
      'aria-invalid': erro ? (true as const) : undefined,
      'aria-describedby': descritores || undefined,
    }
  }

  const { ref, ...campo } = field
  return { field: campo, fieldRef: ref, fieldState, erro, ids, controlProps, obrigatorio: Boolean(required) }
}
