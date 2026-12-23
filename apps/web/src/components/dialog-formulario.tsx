import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@repo/shared'
import { Form, useZodForm } from '@repo/shared/form'
import { useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { DefaultValues, FieldPath, FieldValues } from 'react-hook-form'
import type { z } from 'zod'
import { ErroDaApi } from '~/lib/api'
import { toast } from '~/lib/sonner'

interface DialogFormularioProps<TSchema extends z.ZodType<FieldValues, FieldValues>> {
  titulo: string
  schema: TSchema
  valores: DefaultValues<z.input<TSchema>>
  salvar: (dados: z.output<TSchema>) => Promise<unknown>
  /** Listas recarregadas depois de salvar. */
  recursos: string[]
  sucesso?: string
  rotuloSalvar?: string
  fechar: () => void
  children: ReactNode
}

/** Dialog de cadastro: valida, salva, mostra os erros do servidor nos campos e fecha. */
export const DialogFormulario = <TSchema extends z.ZodType<FieldValues, FieldValues>>({
  titulo,
  schema,
  valores,
  salvar,
  recursos,
  sucesso = 'Salvo.',
  rotuloSalvar = 'Salvar',
  fechar,
  children,
}: DialogFormularioProps<TSchema>) => {
  const cliente = useQueryClient()
  const form = useZodForm({ schema, defaultValues: valores })
  const { isSubmitting } = form.formState

  const enviar = async (dados: z.output<TSchema>) => {
    try {
      await salvar(dados)
    } catch (erro) {
      const campos = erro instanceof ErroDaApi ? Object.entries(erro.campos) : []
      for (const [campo, message] of campos) form.setError(campo as FieldPath<z.input<TSchema>>, { message })
      toast.error(erro instanceof Error ? erro.message : 'Não foi possível salvar.')
      return
    }
    toast.success(sucesso)
    fechar()
    await Promise.all(recursos.map((recurso) => cliente.invalidateQueries({ queryKey: [recurso] })))
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && fechar()}>
      <DialogContent className="max-w-190">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
        </DialogHeader>
        <Form form={form} onSubmit={enviar}>
          <DialogBody className="grid gap-x-4 gap-y-5 md:grid-cols-6">{children}</DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={fechar} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button type="submit" loading={isSubmitting} disabled={isSubmitting}>
              {rotuloSalvar}
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
