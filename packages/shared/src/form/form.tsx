import { FormProvider } from 'react-hook-form'
import type { FieldValues } from 'react-hook-form'
import type { FormProps } from './form.models'

/**
 * Tag `<form>` ligada ao react-hook-form: entrega o contexto aos campos (`useFormContext`) e valida no envio.
 * `noValidate`: as mensagens vêm do schema Zod, não do navegador.
 */
export const Form = <TInput extends FieldValues, TOutput>({
  form,
  onSubmit,
  onInvalid,
  className,
  children,
}: FormProps<TInput, TOutput>) => (
  <FormProvider {...form}>
    <form
      noValidate
      className={className}
      onSubmit={(evento) => {
        void form.handleSubmit(onSubmit, onInvalid)(evento)
      }}
    >
      {children}
    </form>
  </FormProvider>
)
