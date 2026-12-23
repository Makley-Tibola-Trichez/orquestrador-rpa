import { PageHeader } from '@repo/global'
import { variavelEntradaSchema } from '@repo/models'
import { FormInput, FormPasswordInput, FormTextarea } from '@repo/shared/form'
import { useQuery } from '@tanstack/react-query'
import { DialogFormulario } from '~/components/dialog-formulario'
import { api } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { dataHora } from '~/lib/formato'
import { Cadastro } from './cadastro'

export const TelaVariaveis = () => (
  <div className="flex flex-col gap-8">
    <PageHeader title="Variáveis e segredos" description="Chegam às automações como variáveis de ambiente" />
    <Cadastro
      titulo="Variáveis (todas as automações recebem)"
      recurso="variaveis"
      rotuloNovo="Nova variável"
      consulta={useQuery(consultas.variaveis)}
      vazio="Nenhuma variável cadastrada."
      colunas={[
        { titulo: 'Nome', celula: (v) => <code>{v.nome}</code> },
        { titulo: 'Valor', celula: (v) => <span className="block max-w-96 truncate">{v.valor}</span> },
      ]}
      dialogo={(variavel, fechar) => (
        <DialogFormulario
          titulo={variavel ? 'Editar variável' : 'Nova variável'}
          schema={variavelEntradaSchema}
          valores={variavel ?? { nome: '', valor: '' }}
          salvar={(dados) => api.put('variaveis', dados)}
          recursos={['variaveis']}
          fechar={fechar}
        >
          <FormInput
            name="nome"
            label="Nome"
            placeholder="URL_DO_SISTEMA"
            readOnly={Boolean(variavel)}
            required
            className="md:col-span-6"
          />
          <FormTextarea name="valor" label="Valor" className="md:col-span-6" />
        </DialogFormulario>
      )}
    />
    <Cadastro
      titulo="Segredos (só as automações escolhidas recebem)"
      recurso="segredos"
      rotuloNovo="Novo segredo"
      consulta={useQuery(consultas.segredos)}
      vazio="Nenhum segredo cadastrado."
      colunas={[
        { titulo: 'Nome', celula: (s) => <code>{s.nome}</code> },
        { titulo: 'Atualizado em', celula: (s) => dataHora(s.atualizadoEm) },
      ]}
      dialogo={(segredo, fechar) => (
        <DialogFormulario
          titulo={segredo ? 'Trocar o valor do segredo' : 'Novo segredo'}
          schema={variavelEntradaSchema}
          valores={{ nome: segredo?.nome ?? '', valor: '' }}
          salvar={(dados) => api.put('segredos', dados)}
          recursos={['segredos']}
          fechar={fechar}
        >
          <FormInput
            name="nome"
            label="Nome"
            placeholder="SENHA_DO_SISTEMA"
            readOnly={Boolean(segredo)}
            required
            className="md:col-span-3"
          />
          <FormPasswordInput
            name="valor"
            label="Valor"
            autoComplete="new-password"
            helper="Fica cifrado e não aparece de novo."
            required
            className="md:col-span-3"
          />
        </DialogFormulario>
      )}
    />
  </div>
)
