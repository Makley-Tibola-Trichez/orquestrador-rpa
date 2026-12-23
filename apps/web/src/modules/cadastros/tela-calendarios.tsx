import { PageHeader } from '@repo/global'
import { type CalendarioEntrada, calendarioEntradaSchema } from '@repo/models'
import { Button } from '@repo/shared'
import { FormInput, FormSwitch } from '@repo/shared/form'
import { useQuery } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { useFieldArray, useFormContext } from 'react-hook-form'
import { DialogFormulario } from '~/components/dialog-formulario'
import { salvarEm } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { diaCompleto, hoje } from '~/lib/formato'
import { Cadastro } from './cadastro'
import { feriadosNacionais } from './feriados'

const CamposDias = () => {
  const { control, getValues } = useFormContext<CalendarioEntrada>()
  const { fields, append, remove } = useFieldArray({ control, name: 'dias' })
  const ano = Number(hoje().slice(0, 4))
  const incluirNacionais = (doAno: number) => {
    const existentes = new Set(getValues('dias').map((d) => d.dia))
    append(
      feriadosNacionais(doAno).filter((d) => !existentes.has(d.dia)),
      { shouldFocus: false },
    )
  }

  return (
    <div className="flex flex-col gap-3 md:col-span-6">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto font-bold">Dias não úteis</h3>
        {[ano, ano + 1].map((opcao) => (
          <Button
            key={opcao}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => incluirNacionais(opcao)}
          >
            Feriados nacionais de {opcao}
          </Button>
        ))}
        <Button type="button" size="sm" variant="outline" onClick={() => append({ dia: '', descricao: '' })}>
          <Plus aria-hidden /> Dia
        </Button>
      </div>
      {fields.map((campo, indice) => (
        <div key={campo.id} className="flex items-start gap-2">
          <FormInput name={`dias.${indice}.dia`} type="date" aria-label="Dia" className="w-44" />
          <FormInput
            name={`dias.${indice}.descricao`}
            placeholder="Descrição"
            aria-label="Descrição"
            className="flex-1"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Remover dia"
            onClick={() => remove(indice)}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      ))}
    </div>
  )
}

export const TelaCalendarios = () => (
  <div className="flex flex-col gap-6">
    <PageHeader
      title="Calendários"
      description="Feriados e folgas em que os agendamentos são pulados ou adiados"
    />
    <Cadastro
      titulo="Calendários de dias não úteis"
      recurso="calendarios"
      rotuloNovo="Novo calendário"
      consulta={useQuery(consultas.calendarios)}
      vazio="Nenhum calendário cadastrado."
      colunas={[
        { titulo: 'Calendário', celula: (c) => <span className="font-semibold">{c.nome}</span> },
        { titulo: 'Fim de semana', celula: (c) => (c.bloqueiaFimDeSemana ? 'Não útil' : 'Útil') },
        { titulo: 'Dias cadastrados', celula: (c) => c.dias.length },
        {
          titulo: 'Próximo',
          celula: (c) => {
            const proximo = c.dias.find((d) => d.dia >= hoje())
            return proximo ? `${diaCompleto(proximo.dia)} ${proximo.descricao}` : '-'
          },
        },
      ]}
      dialogo={(calendario, fechar) => (
        <DialogFormulario
          titulo={calendario ? 'Editar calendário' : 'Novo calendário'}
          schema={calendarioEntradaSchema}
          valores={calendario ?? { nome: '', bloqueiaFimDeSemana: true, dias: [] }}
          salvar={salvarEm('calendarios', calendario?.id)}
          recursos={['calendarios', 'agendamentos']}
          fechar={fechar}
        >
          <FormInput name="nome" label="Nome" required className="md:col-span-6" />
          <FormSwitch
            name="bloqueiaFimDeSemana"
            label="Sábados e domingos também são não úteis"
            className="md:col-span-6"
          />
          <CamposDias />
        </DialogFormulario>
      )}
    />
  </div>
)
