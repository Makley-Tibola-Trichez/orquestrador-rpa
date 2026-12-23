import { type AutomacaoResumo, automacaoEntradaSchema } from '@repo/models'
import { FormInput, FormSelect, FormSwitch, FormTextarea } from '@repo/shared/form'
import { useQuery } from '@tanstack/react-query'
import { DialogFormulario } from '~/components/dialog-formulario'
import { salvarEm } from '~/lib/api'
import { consultas } from '~/lib/consultas'

const NOVA = {
  nome: '',
  chave: '',
  descricao: '',
  areaId: '',
  processoId: '',
  gitlabUrl: '',
  limite: 1,
  tempoLimiteMin: 60,
  retentativas: 0,
  esperaRetentativaS: 60,
  ativo: true,
}

const opcoes = (itens: Array<{ id: string; nome: string; ativo: boolean }>, atual?: string) =>
  itens.filter((i) => i.ativo || i.id === atual).map((i) => ({ value: i.id, label: i.nome }))

export const DialogAutomacao = ({ editando, fechar }: { editando?: AutomacaoResumo; fechar: () => void }) => {
  const { data: areas = [] } = useQuery(consultas.areas)
  const { data: processos = [] } = useQuery(consultas.processos)

  return (
    <DialogFormulario
      titulo={editando ? 'Editar automação' : 'Nova automação'}
      schema={automacaoEntradaSchema}
      valores={editando ?? NOVA}
      salvar={salvarEm('automacoes', editando?.id)}
      recursos={['automacoes', 'agendamentos', 'painel']}
      fechar={fechar}
    >
      <FormInput name="nome" label="Nome" required className="md:col-span-3" />
      <FormInput
        name="chave"
        label="Chave"
        placeholder="conciliacao-bancaria"
        helper='A mesma "chave" do rpa.json que está na VM.'
        required
        className="md:col-span-3"
      />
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
      <FormInput name="gitlabUrl" label="Link do GitLab" type="url" className="md:col-span-6" />
      <FormTextarea name="descricao" label="Descrição" className="md:col-span-6" />
      <FormInput
        name="limite"
        label="Execuções ao mesmo tempo"
        type="number"
        min={1}
        helper="Somando todas as VMs."
        className="md:col-span-3"
      />
      <FormInput
        name="tempoLimiteMin"
        label="Tempo limite (min)"
        type="number"
        min={1}
        className="md:col-span-3"
      />
      <FormInput
        name="retentativas"
        label="Repetir se falhar"
        type="number"
        min={0}
        helper="Quantas vezes. Use 0 se repetir puder duplicar algo."
        className="md:col-span-3"
      />
      <FormInput
        name="esperaRetentativaS"
        label="Espera antes de repetir (s)"
        type="number"
        min={0}
        className="md:col-span-3"
      />
      <FormSwitch name="ativo" label="Ativa (os agendamentos rodam)" className="md:col-span-6" />
    </DialogFormulario>
  )
}
