import { ConfirmDialog, PageHeader, RowActionsMenu } from '@repo/global'
import {
  type CredencialWorker,
  type Pool,
  poolEntradaSchema,
  type Presenca,
  workerEntradaSchema,
  type WorkerResumo,
} from '@repo/models'
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@repo/shared'
import { FormInput, FormSelect, FormSwitch } from '@repo/shared/form'
import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Copiavel } from '~/components/copiavel'
import { DialogFormulario } from '~/components/dialog-formulario'
import { Excluir } from '~/components/excluir'
import { Tabela } from '~/components/tabela'
import { useAcao } from '~/hooks/use-acao'
import { api, salvarEm } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { dataHora } from '~/lib/formato'
import { DialogVariaveis } from './dialog-variaveis'

const PRESENCAS: Record<
  Presenca,
  { rotulo: string; variante: 'tagSuccess' | 'tagWarning' | 'tagDestructive' }
> = {
  online: { rotulo: 'Online', variante: 'tagSuccess' },
  instavel: { rotulo: 'Instável', variante: 'tagWarning' },
  offline: { rotulo: 'Offline', variante: 'tagDestructive' },
}

type Aberto =
  | { tipo: 'pool' | 'excluir-pool'; pool?: Pool }
  | { tipo: 'vm' | 'excluir-vm' | 'segredo' | 'variaveis'; vm?: WorkerResumo }

/** Única configuração feita na VM, uma vez. O resto chega com cada execução. */
const arquivoEnv = (c: CredencialWorker) =>
  [
    `ORQUESTRADOR_URL=${c.orquestradorUrl}`,
    `WORKER_CLIENT_ID=${c.clientId}`,
    `WORKER_CLIENT_SECRET=${c.clientSecret}`,
  ].join('\n')

const DialogCredencial = ({ credencial, fechar }: { credencial: CredencialWorker; fechar: () => void }) => (
  <Dialog open onOpenChange={(aberto) => !aberto && fechar()}>
    <DialogContent className="max-w-170">
      <DialogHeader>
        <DialogTitle>Credencial da VM</DialogTitle>
      </DialogHeader>
      <DialogBody className="flex flex-col gap-4">
        <Alert variant="warning">
          <AlertDescription>
            Copie agora: o segredo não aparece de novo. Se perder, gere outro no menu da VM.
          </AlertDescription>
        </Alert>
        <Copiavel
          titulo="Conteúdo completo do arquivo .env do worker, na VM"
          texto={arquivoEnv(credencial)}
        />
        <Button className="self-end" onClick={fechar}>
          Já copiei
        </Button>
      </DialogBody>
    </DialogContent>
  </Dialog>
)

export const TelaMaquinas = () => {
  const pools = useQuery(consultas.pools)
  const vms = useQuery(consultas.workers)
  const [aberto, setAberto] = useState<Aberto>()
  const [credencial, setCredencial] = useState<CredencialWorker>()
  const fechar = () => setAberto(undefined)
  const trocar = useAcao((id: string) => api.post<CredencialWorker>(`workers/${id}/segredo`), {
    recursos: ['workers'],
    aoConcluir: (nova) => {
      fechar()
      setCredencial(nova)
    },
  })
  const salvarVm = async (dados: unknown) => {
    const vm = aberto && 'vm' in aberto ? aberto.vm : undefined
    if (vm) await api.put(`workers/${vm.id}`, dados)
    else setCredencial(await api.post<CredencialWorker>('workers', dados))
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Pools e VMs"
        description="Um pool agrupa VMs equivalentes. Cada automação ou agendamento escolhe um pool."
        actions={
          <>
            <Button variant="outline" onClick={() => setAberto({ tipo: 'pool' })}>
              <Plus aria-hidden /> Novo pool
            </Button>
            <Button disabled={!pools.data?.length} onClick={() => setAberto({ tipo: 'vm' })}>
              <Plus aria-hidden /> Nova VM
            </Button>
          </>
        }
      />
      <h2 className="text-base font-bold">Pools</h2>
      <Tabela
        consulta={pools}
        itens={pools.data}
        vazio="Crie um pool para depois cadastrar as VMs."
        colunas={[
          {
            titulo: 'Pool',
            celula: (p) => (
              <>
                <span className="font-semibold">{p.nome}</span>
                <span className="block text-muted-foreground">{p.descricao}</span>
              </>
            ),
          },
          { titulo: 'VMs online', celula: (p) => `${p.vmsOnline} de ${p.vms}` },
          { titulo: 'Simultâneas por VM', celula: (p) => p.limitePorVm },
          { titulo: 'Itens de fila por VM', celula: (p) => p.limiteFilaPorVm || 'Desligado' },
          { titulo: 'Rodando', celula: (p) => p.rodando },
          { titulo: 'Na fila', celula: (p) => p.naFila },
          {
            titulo: 'Estado',
            celula: (p) => (
              <Badge variant={p.pausado ? 'tagWarning' : 'tagSuccess'}>
                {p.pausado ? 'Pausado' : 'Ativo'}
              </Badge>
            ),
          },
          {
            titulo: 'Ações',
            className: 'text-right',
            celula: (p) => (
              <RowActionsMenu label={`Ações de ${p.nome}`}>
                <DropdownMenuItem onClick={() => setAberto({ tipo: 'pool', pool: p })}>
                  Editar
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setAberto({ tipo: 'excluir-pool', pool: p })}>
                  Excluir
                </DropdownMenuItem>
              </RowActionsMenu>
            ),
          },
        ]}
      />
      <h2 className="text-base font-bold">VMs</h2>
      <Tabela
        consulta={vms}
        itens={vms.data}
        vazio="Nenhuma VM cadastrada."
        colunas={[
          {
            titulo: 'VM',
            celula: (vm) => (
              <>
                <span className="font-semibold">{vm.nome}</span>
                <span className="block text-muted-foreground">{vm.maquina ?? 'Nunca conectou'}</span>
              </>
            ),
          },
          { titulo: 'Pool', celula: (vm) => vm.pool },
          {
            titulo: 'Estado',
            celula: (vm) => (
              <div className="flex gap-1">
                {vm.ativo ? (
                  <Badge variant={PRESENCAS[vm.presenca].variante}>{PRESENCAS[vm.presenca].rotulo}</Badge>
                ) : (
                  <Badge variant="tagMuted">Desativada</Badge>
                )}
                {vm.pausado ? <Badge variant="tagWarning">Pausada</Badge> : null}
              </div>
            ),
          },
          { titulo: 'Último sinal', celula: (vm) => dataHora(vm.ultimoSinalEm) },
          { titulo: 'Rodando', celula: (vm) => vm.rodando },
          {
            titulo: 'Ações',
            className: 'text-right',
            celula: (vm) => (
              <RowActionsMenu label={`Ações de ${vm.nome}`}>
                <DropdownMenuItem onClick={() => setAberto({ tipo: 'vm', vm })}>Editar</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setAberto({ tipo: 'variaveis', vm })}>
                  Variáveis de ambiente
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setAberto({ tipo: 'segredo', vm })}>
                  Gerar novo segredo
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setAberto({ tipo: 'excluir-vm', vm })}>
                  Excluir
                </DropdownMenuItem>
              </RowActionsMenu>
            ),
          },
        ]}
      />

      {aberto?.tipo === 'pool' ? (
        <DialogFormulario
          titulo={aberto.pool ? 'Editar pool' : 'Novo pool'}
          schema={poolEntradaSchema}
          valores={
            aberto.pool ?? { nome: '', descricao: '', limitePorVm: 1, limiteFilaPorVm: 0, pausado: false }
          }
          salvar={salvarEm('pools', aberto.pool?.id)}
          recursos={['pools', 'agendamentos', 'workers', 'filas']}
          fechar={fechar}
        >
          <FormInput name="nome" label="Nome" required className="md:col-span-6" />
          <FormInput
            name="limitePorVm"
            label="Simultâneas por VM"
            type="number"
            min={1}
            helper="Agendadas e sob demanda. Use 1 se o robô usa a tela."
            required
            className="md:col-span-3"
          />
          <FormInput
            name="limiteFilaPorVm"
            label="Itens de fila por VM"
            type="number"
            min={0}
            helper="Vagas à parte, que se somam às de cima. Com 0, o pool não atende filas."
            required
            className="md:col-span-3"
          />
          <FormInput name="descricao" label="Descrição" className="md:col-span-6" />
          <FormSwitch
            name="pausado"
            label="Pausado (nada novo começa neste pool)"
            className="md:col-span-6"
          />
        </DialogFormulario>
      ) : null}
      {aberto?.tipo === 'vm' ? (
        <DialogFormulario
          titulo={aberto.vm ? 'Editar VM' : 'Nova VM'}
          schema={workerEntradaSchema}
          valores={aberto.vm ?? { nome: '', poolId: '', pausado: false, ativo: true }}
          salvar={salvarVm}
          recursos={['workers', 'pools', 'painel']}
          fechar={fechar}
        >
          <FormInput name="nome" label="Nome" placeholder="VM-RPA-01" required className="md:col-span-3" />
          <FormSelect
            name="poolId"
            label="Pool"
            options={(pools.data ?? []).map((p) => ({ value: p.id, label: p.nome }))}
            placeholder="Escolha"
            required
            className="md:col-span-3"
          />
          <FormSwitch name="pausado" label="Pausada (termina o que está rodando)" className="md:col-span-3" />
          <FormSwitch name="ativo" label="Ativa (pode se conectar)" className="md:col-span-3" />
        </DialogFormulario>
      ) : null}
      {aberto?.tipo === 'variaveis' && aberto.vm ? <DialogVariaveis vm={aberto.vm} fechar={fechar} /> : null}
      {aberto?.tipo === 'segredo' && aberto.vm ? (
        <ConfirmDialog
          title={`Gerar novo segredo para ${aberto.vm.nome}?`}
          description="O segredo atual para de funcionar na hora e a VM fica offline até receber o novo."
          confirmLabel="Gerar"
          loading={trocar.isPending}
          onConfirm={() => aberto.vm && trocar.mutate(aberto.vm.id)}
          onClose={fechar}
        />
      ) : null}
      {aberto?.tipo === 'excluir-pool' && aberto.pool ? (
        <Excluir recurso="pools" item={aberto.pool} fechar={fechar} />
      ) : null}
      {aberto?.tipo === 'excluir-vm' && aberto.vm ? (
        <Excluir recurso="workers" item={aberto.vm} fechar={fechar} />
      ) : null}
      {credencial ? (
        <DialogCredencial credencial={credencial} fechar={() => setCredencial(undefined)} />
      ) : null}
    </div>
  )
}
