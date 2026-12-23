import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import type { FieldValues, Resolver } from 'react-hook-form'
import type { z } from 'zod'
import type { UseZodFormOptions } from './form.models'

/** react-hook-form com validação por schema Zod. Os tipos do formulário vêm do schema. */
export const useZodForm = <TSchema extends z.ZodType<FieldValues, FieldValues>>({
  schema,
  defaultValues,
  mode = 'onTouched',
}: UseZodFormOptions<TSchema>) =>
  useForm<z.input<TSchema>, unknown, z.output<TSchema>>({
    // Cast: o resolver tipa pelo schema genérico; aqui o schema concreto dá input e output exatos
    resolver: zodResolver(schema) as unknown as Resolver<z.input<TSchema>, unknown, z.output<TSchema>>,
    defaultValues,
    mode,
  })
