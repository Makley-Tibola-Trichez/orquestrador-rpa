import { ConfirmDialog, PageHeader, RowActionsMenu } from '@repo/global'
import { type CredencialIntegracao, type Fila, type Integracao, integracaoEntradaSchema } from '@repo/models'
import {
  Alert,
  AlertDescription,
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DropdownMenuItem,
  DropdownMenuSeparator,
  Label,
} from '@repo/shared'
import { FormInput, FormSwitch } from '@repo/shared/form'
import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useController } from 'react-hook-form'
import { Copiavel } from '~/components/copiavel'
import { DialogFormulario } from '~/components/dialog-formulario'
import { SeloAtivo } from '~/components/estado-execucao'
import { Excluir } from '~/components/excluir'
import { Tabela } from '~/components/tabela'
import { useAcao } from '~/hooks/use-acao'
import { api } from '~/lib/api'
import { consultas } from '~/lib/consultas'

const FilasPermitidas = ({ filas }: { filas: Fila[] }) => {
  const { field } = useController({ name: 'filaIds' })
  const marcadas = field.value as string[]
  return (
    <fieldset className="flex flex-col gap-3 md:col-span-6">
      <legend className="mb-3 font-semibold">Filas em que pode registrar itens</legend>
      {filas.length === 0 ? <p>Crie antes uma automação do tipo Fila.</p> : null}
      {filas.map((fila) => (
        <Label key={fila.id} className="flex items-center gap-2 font-normal">
          <Checkbox
            checked={marcadas.includes(fila.id)}
            onCheckedChange={(marcada) =>
              field.onChange(marcada ? [...marcadas, fila.id] : marcadas.filter((id) => id !== fila.id))
            }
          />
          {fila.nome}
        </Label>
      ))}
    </fieldset>
  )
}

const comoUsar = (c: CredencialIntegracao) => `1. Pedir o token, válido por 10 minutos:
POST ${c.orquestradorUrl}/auth/token
Authorization: Basic base64(CLIENT_ID:CLIENT_SECRET)
Content-Type: application/x-www-form-urlencoded

grant_type=client_credentials

2. Registrar de 1 a 500 itens:
POST ${c.orquestradorUrl}/api/filas/ID_DA_FILA/itens
Authorization: Bearer TOKEN
Content-Type: application/json

{"itens":[{"referencia":"pedido-123","prioridade":0,"dados":{"cliente":"ACME"}}]}`

const DialogCredencial = ({ c, fechar }: { c: CredencialIntegracao; fechar: () => void }) => (
  <Dialog open onOpenChange={(aberto) => !aberto && fechar()}>
    <DialogContent className="max-w-190">
      <DialogHeader>
        <DialogTitle>Credencial da integração</DialogTitle>
      </DialogHeader>
      <DialogBody className="flex flex-col gap-4">
        <Alert variant="warning">
          <AlertDescription>
            Copie agora: o segredo não aparece de novo. Se perder, gere outro no menu da integração.
          </AlertDescription>
        </Alert>
        <Copiavel titulo="Credencial" texto={`CLIENT_ID=${c.clientId}\nCLIENT_SECRET=${c.clientSecret}`} />
        <Copiavel titulo="Como usar" texto={comoUsar(c)} />
        <Button className="self-end" onClick={fechar}>
          Já copiei
        </Button>
      </DialogBody>
    </DialogContent>
  </Dialog>
)

type Aberto = { tipo: 'editar' | 'segredo' | 'excluir'; item?: Integracao }

export const TelaIntegracoes = () => {
  const consulta = useQuery(consultas.integracoes)
  const { data: filas = [] } = useQuery(consultas.filas)
  const [aberto, setAberto] = useState<Aberto>()
  const [credencial, setCredencial] = useState<CredencialIntegracao>()
  const fechar = () => setAberto(undefined)
  const trocar = useAcao((id: string) => api.post<CredencialIntegracao>(`integracoes/${id}/segredo`), {
    recursos: ['integracoes'],
    aoConcluir: (nova) => {
      fechar()
      setCredencial(nova)
    },
  })
  const salvar = async (dados: unknown) => {
    if (aberto?.item) await api.put(`integracoes/${aberto.item.id}`, dados)
    else setCredencial(await api.post<CredencialIntegracao>('integracoes', dados))
  }
  const nomes = (ids: string[]) =>
    filas
      .filter((fila) => ids.includes(fila.id))
      .map((fila) => fila.nome)
      .join(', ') || 'Nenhuma'

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Integrações"
        description="Sistemas externos que registram itens nas filas"
        actions={
          <Button onClick={() => setAberto({ tipo: 'editar' })}>
            <Plus aria-hidden /> Nova integração
          </Button>
        }
      />
      <Tabela
        consulta={consulta}
        itens={consulta.data}
        vazio="Nenhuma integração cadastrada."
        colunas={[
          { titulo: 'Sistema', celula: (i) => <span className="font-semibold">{i.nome}</span> },
          { titulo: 'Filas', celula: (i) => nomes(i.filaIds) },
          { titulo: 'Client ID', celula: (i) => <code>{i.clientId}</code> },
          { titulo: 'Estado', celula: (i) => <SeloAtivo ativo={i.ativo} /> },
          {
            titulo: 'Ações',
            className: 'text-right',
            celula: (item) => (
              <RowActionsMenu label={`Ações de ${item.nome}`}>
                <DropdownMenuItem onClick={() => setAberto({ tipo: 'editar', item })}>
                  Editar
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setAberto({ tipo: 'segredo', item })}>
                  Gerar novo segredo
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setAberto({ tipo: 'excluir', item })}>
                  Excluir
                </DropdownMenuItem>
              </RowActionsMenu>
            ),
          },
        ]}
      />
      {aberto?.tipo === 'editar' ? (
        <DialogFormulario
          titulo={aberto.item ? 'Editar integração' : 'Nova integração'}
          schema={integracaoEntradaSchema}
          valores={aberto.item ?? { nome: '', filaIds: [], ativo: true }}
          salvar={salvar}
          recursos={['integracoes']}
          fechar={fechar}
        >
          <FormInput
            name="nome"
            label="Nome do sistema"
            placeholder="ERP"
            required
            className="md:col-span-6"
          />
          <FilasPermitidas filas={filas} />
          <FormSwitch name="ativo" label="Ativa (pode registrar itens)" className="md:col-span-6" />
        </DialogFormulario>
      ) : null}
      {aberto?.tipo === 'segredo' && aberto.item ? (
        <ConfirmDialog
          title={`Gerar novo segredo para ${aberto.item.nome}?`}
          description="O segredo atual deixa de servir para pedir tokens. Um token já emitido vale por até 10 minutos."
          confirmLabel="Gerar"
          loading={trocar.isPending}
          onConfirm={() => aberto.item && trocar.mutate(aberto.item.id)}
          onClose={fechar}
        />
      ) : null}
      {aberto?.tipo === 'excluir' && aberto.item ? (
        <Excluir recurso="integracoes" item={aberto.item} fechar={fechar} />
      ) : null}
      {credencial ? <DialogCredencial c={credencial} fechar={() => setCredencial(undefined)} /> : null}
    </div>
  )
}
