import { type Fila, itemEntradaSchema } from '@repo/models'
import { FormInput, FormTextarea } from '@repo/shared/form'
import { z } from 'zod'
import { DialogFormulario } from '~/components/dialog-formulario'
import { api } from '~/lib/api'
import { parametrosTextoSchema } from '~/lib/parametros'

/** Sem prioridade informada vale a da automação. */
const registrarFormSchema = z
  .object({ referencia: z.string(), prioridade: z.string(), dados: parametrosTextoSchema })
  .transform(({ prioridade, ...item }): z.input<typeof itemEntradaSchema> =>
    prioridade === '' ? item : { ...item, prioridade },
  )
  .pipe(itemEntradaSchema)

export const DialogRegistrar = ({ fila, fechar }: { fila: Fila; fechar: () => void }) => (
  <DialogFormulario
    titulo={`Registrar item em ${fila.nome}`}
    schema={registrarFormSchema}
    valores={{ referencia: '', prioridade: '', dados: '{}' }}
    salvar={async (item) => {
      const { itens } = await api.post<{ itens: Array<{ repetido: boolean }> }>(
        `filas/${fila.id}/itens`,
        item,
      )
      if (itens[0]?.repetido) throw new Error('Esta referência já existe nesta fila. Nada foi criado.')
    }}
    recursos={['filas']}
    sucesso="Item registrado."
    rotuloSalvar="Registrar"
    fechar={fechar}
  >
    <FormInput
      name="referencia"
      label="Referência"
      placeholder="pedido-123"
      helper="Identifica o item. A mesma referência nunca entra duas vezes nesta fila."
      required
      className="md:col-span-4"
    />
    <FormInput
      name="prioridade"
      label="Prioridade"
      type="number"
      min={-100}
      max={100}
      helper="Vazio: a da automação."
      className="md:col-span-2"
    />
    <FormTextarea
      name="dados"
      label="Dados (JSON)"
      helper="Chegam ao programa por $ItemJson e pelo arquivo de parâmetros."
      spellCheck={false}
      className="font-mono md:col-span-6"
    />
  </DialogFormulario>
)
