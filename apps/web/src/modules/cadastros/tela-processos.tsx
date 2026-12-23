import { PageHeader } from '@repo/global'
import { areaEntradaSchema, processoEntradaSchema } from '@repo/models'
import { FormInput, FormSwitch, FormTextarea } from '@repo/shared/form'
import { useQuery } from '@tanstack/react-query'
import { DialogFormulario } from '~/components/dialog-formulario'
import { SeloAtivo } from '~/components/estado-execucao'
import { salvarEm } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { Cadastro } from './cadastro'

export const TelaProcessos = () => (
  <div className="flex flex-col gap-8">
    <PageHeader title="Processos e áreas" description="Toda automação pertence a um processo e a uma área" />
    <Cadastro
      titulo="Processos"
      recurso="processos"
      rotuloNovo="Novo processo"
      consulta={useQuery(consultas.processos)}
      vazio="Nenhum processo cadastrado."
      colunas={[
        { titulo: 'Processo', celula: (p) => <span className="font-semibold">{p.nome}</span> },
        { titulo: 'Tempo manual', celula: (p) => `${p.tempoManualMin.toLocaleString('pt-BR')} min` },
        { titulo: 'Estado', celula: (p) => <SeloAtivo ativo={p.ativo} /> },
      ]}
      dialogo={(processo, fechar) => (
        <DialogFormulario
          titulo={processo ? 'Editar processo' : 'Novo processo'}
          schema={processoEntradaSchema}
          valores={processo ?? { nome: '', descricao: '', tempoManualMin: '', ativo: true }}
          salvar={salvarEm('processos', processo?.id)}
          recursos={['processos', 'automacoes']}
          fechar={fechar}
        >
          <FormInput name="nome" label="Nome" required className="md:col-span-4" />
          <FormInput
            name="tempoManualMin"
            label="Tempo manual médio (min)"
            type="number"
            min={0}
            step="any"
            helper="Base do cálculo de tempo poupado."
            required
            className="md:col-span-2"
          />
          <FormTextarea name="descricao" label="Descrição" className="md:col-span-6" />
          <FormSwitch name="ativo" label="Ativo" className="md:col-span-6" />
        </DialogFormulario>
      )}
    />
    <Cadastro
      titulo="Áreas"
      recurso="areas"
      rotuloNovo="Nova área"
      consulta={useQuery(consultas.areas)}
      vazio="Nenhuma área cadastrada."
      colunas={[
        { titulo: 'Área', celula: (a) => <span className="font-semibold">{a.nome}</span> },
        { titulo: 'Estado', celula: (a) => <SeloAtivo ativo={a.ativo} /> },
      ]}
      dialogo={(area, fechar) => (
        <DialogFormulario
          titulo={area ? 'Editar área' : 'Nova área'}
          schema={areaEntradaSchema}
          valores={area ?? { nome: '', ativo: true }}
          salvar={salvarEm('areas', area?.id)}
          recursos={['areas', 'automacoes']}
          fechar={fechar}
        >
          <FormInput name="nome" label="Nome" required className="md:col-span-6" />
          <FormSwitch name="ativo" label="Ativa" className="md:col-span-6" />
        </DialogFormulario>
      )}
    />
  </div>
)
