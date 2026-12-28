import type { AutomacaoResumo } from '@repo/models'
import { FormTextarea } from '@repo/shared/form'
import { useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { DialogFormulario } from '~/components/dialog-formulario'
import { api } from '~/lib/api'
import { parametrosTextoSchema } from '~/lib/parametros'

const executarFormSchema = z.object({ parametros: parametrosTextoSchema })

/** Pede uma execução de uma automação do tipo Execução. */
export const DialogExecutarAutomacao = ({ a, fechar }: { a: AutomacaoResumo; fechar: () => void }) => {
  const navegar = useNavigate()
  return (
    <DialogFormulario
      titulo={`Executar ${a.nome}`}
      schema={executarFormSchema}
      valores={{ parametros: '{}' }}
      salvar={async (dados) => {
        const { id } = await api.post<{ id: string }>(`automacoes/${a.id}/executar`, dados)
        await navegar({ to: '/execucoes/$id', params: { id } })
      }}
      recursos={['execucoes', 'automacoes', 'painel']}
      sucesso="Execução na fila."
      rotuloSalvar="Executar"
      fechar={fechar}
    >
      <FormTextarea
        name="parametros"
        label="Parâmetros desta execução (JSON)"
        helper="Chegam ao programa no arquivo indicado por RPA_PARAMETROS_ARQUIVO."
        spellCheck={false}
        className="font-mono md:col-span-6"
      />
    </DialogFormulario>
  )
}
