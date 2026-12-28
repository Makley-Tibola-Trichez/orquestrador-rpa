import { Button } from '@repo/shared'
import { FormInput, FormRadioGroup, FormSelect, FormSwitch, FormTextarea } from '@repo/shared/form'
import { useQuery } from '@tanstack/react-query'
import { useFormContext, useWatch } from 'react-hook-form'
import { consultas } from '~/lib/consultas'
import { NENHUM } from '~/lib/opcoes'
import { MODELOS } from './automacao.form'

const ORIGENS = [
  { value: 'git', label: 'Baixar do GitLab' },
  { value: 'pasta', label: 'Usar uma pasta que já está na VM' },
]

/** De onde vem o código e como executá-lo. Substitui qualquer arquivo de configuração na VM. */
export const CamposCodigo = () => {
  const { setValue } = useFormContext()
  const origem: unknown = useWatch({ name: 'origemCodigo' })
  const { data: segredos = [] } = useQuery(consultas.segredos)
  const usarModelo = (modelo: (typeof MODELOS)[number]) => {
    setValue('preparacao', modelo.preparacao, { shouldDirty: true })
    setValue('comando', modelo.comando, { shouldDirty: true, shouldValidate: true })
  }

  return (
    <>
      <h3 className="font-bold md:col-span-6">Código</h3>
      <FormRadioGroup
        name="origemCodigo"
        label="Origem"
        options={ORIGENS}
        orientation="horizontal"
        className="md:col-span-6"
      />
      {origem === 'git' ? (
        <>
          <FormInput
            name="gitlabUrl"
            label="Link do projeto no GitLab"
            type="url"
            placeholder="https://gitlab.com/grupo/projeto"
            required
            className="md:col-span-6"
          />
          <FormInput
            name="gitReferencia"
            label="Branch ou tag"
            helper="Cada execução usa a versão mais nova."
            required
            className="md:col-span-3"
          />
          <FormSelect
            name="gitSegredoId"
            label="Token de leitura"
            options={[
              { value: NENHUM, label: 'Nenhum (projeto público)' },
              ...segredos.map((s) => ({ value: s.id, label: s.nome })),
            ]}
            helper="Crie no GitLab com read_repository e guarde em Segredos."
            className="md:col-span-3"
          />
        </>
      ) : (
        <FormInput
          name="pastaLocal"
          label="Pasta na VM"
          placeholder="C:\rpas\conciliacao"
          helper="Precisa existir em todas as VMs do pool."
          required
          className="md:col-span-6"
        />
      )}
      <FormInput
        name="diretorio"
        label="Subpasta do programa"
        placeholder="robos/conciliacao"
        helper="Deixe vazio se o programa fica na raiz."
        className="md:col-span-6"
      />

      <h3 className="font-bold md:col-span-6">Execução</h3>
      <div className="flex flex-wrap items-center gap-2 md:col-span-6">
        <span className="text-muted-foreground">Preencher com um modelo:</span>
        {MODELOS.map((modelo) => (
          <Button
            key={modelo.nome}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => usarModelo(modelo)}
          >
            {modelo.nome}
          </Button>
        ))}
      </div>
      <FormTextarea
        name="preparacao"
        label="Preparação (PowerShell)"
        helper="Roda antes de cada execução, para instalar dependências."
        spellCheck={false}
        className="md:col-span-6 [&_textarea]:font-mono"
      />
      <FormTextarea
        name="comando"
        label="Comando (PowerShell)"
        helper="Terminar com código 0 é sucesso; qualquer outro é falha."
        spellCheck={false}
        required
        className="md:col-span-6 [&_textarea]:font-mono"
      />
      <FormSwitch
        name="cancelamentoCooperativo"
        label="Encerra sozinha ao ser cancelada"
        className="md:col-span-3"
      />
      <FormSwitch name="mostrarJanela" label="Mostrar a janela do console" className="md:col-span-3" />
    </>
  )
}
