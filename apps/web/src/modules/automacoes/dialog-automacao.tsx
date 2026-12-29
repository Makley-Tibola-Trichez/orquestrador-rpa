import type { AutomacaoResumo } from '@repo/models'
import { FormInput, FormSelect, FormSwitch, FormTextarea } from '@repo/shared/form'
import { useQuery } from '@tanstack/react-query'
import { DialogFormulario } from '~/components/dialog-formulario'
import { salvarEm } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { automacaoFormSchema, valoresIniciais } from './automacao.form'
import { CamposCodigo } from './campos-codigo'
import { CamposLimites, CamposTipo } from './campos-tipo'

const opcoes = (itens: Array<{ id: string; nome: string; ativo: boolean }>, atual?: string) =>
  itens.filter((i) => i.ativo || i.id === atual).map((i) => ({ value: i.id, label: i.nome }))

export const DialogAutomacao = ({ editando, fechar }: { editando?: AutomacaoResumo; fechar: () => void }) => {
  const { data: areas = [] } = useQuery(consultas.areas)
  const { data: processos = [] } = useQuery(consultas.processos)

  return (
    <DialogFormulario
      titulo={editando ? 'Editar automação' : 'Nova automação'}
      schema={automacaoFormSchema}
      valores={valoresIniciais(editando)}
      salvar={salvarEm('automacoes', editando?.id)}
      recursos={['automacoes', 'agendamentos', 'filas', 'painel']}
      fechar={fechar}
    >
      <FormInput name="nome" label="Nome" required className="md:col-span-6" />
      <FormSelect
        name="areaId"
        label="Área"
        options={opcoes(areas, editando?.areaId)}
        placeholder={areas.length ? 'Escolha' : 'Cadastre uma área antes'}
        required
        className="md:col-span-3"
      />
      <FormSelect
        name="processoId"
        label="Processo"
        options={opcoes(processos, editando?.processoId)}
        placeholder={processos.length ? 'Escolha' : 'Cadastre um processo antes'}
        required
        className="md:col-span-3"
      />
      <FormTextarea name="descricao" label="Descrição" className="md:col-span-6" />
      <CamposTipo />
      <CamposCodigo />
      <CamposLimites />
      <FormSwitch name="ativo" label="Ativa (pode rodar)" className="md:col-span-6" />
    </DialogFormulario>
  )
}
