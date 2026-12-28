import type { AutomacaoResumo } from '@repo/models'
import { Checkbox, Label } from '@repo/shared'
import { FormInput, FormRadioGroup, FormSelect, FormSwitch } from '@repo/shared/form'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useController, useWatch } from 'react-hook-form'
import { consultas } from '~/lib/consultas'

const TIPOS = [
  { value: 'execucao', label: 'Execução', description: 'Roda quando alguém clica em Executar.' },
  { value: 'agendada', label: 'Agendada', description: 'Roda nos horários dos agendamentos dela.' },
  { value: 'fila', label: 'Fila', description: 'Roda uma vez para cada item registrado na fila dela.' },
]

export const useTipo = () => useWatch({ name: 'tipo' }) as AutomacaoResumo['tipo']

const VmsPermitidas = ({ poolId }: { poolId: string }) => {
  const { field } = useController({ name: 'vmIds' })
  const { data: vms = [] } = useQuery(consultas.workers)
  const marcadas = field.value as string[]
  const doPool = vms.filter((vm) => vm.poolId === poolId)
  const { onChange } = field

  // O pool mudou: as marcadas do anterior não valem mais
  useEffect(() => {
    const doOutro = new Set(vms.filter((vm) => vm.poolId !== poolId).map((vm) => vm.id))
    if (marcadas.some((id) => doOutro.has(id))) onChange(marcadas.filter((id) => !doOutro.has(id)))
  }, [vms, poolId, marcadas, onChange])

  if (doPool.length === 0) return null

  return (
    <fieldset className="flex flex-col gap-2 md:col-span-6">
      <legend className="mb-2 font-semibold">VMs que podem receber itens</legend>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {doPool.map((vm) => (
          <Label key={vm.id} className="flex items-center gap-2 font-normal">
            <Checkbox
              checked={marcadas.includes(vm.id)}
              onCheckedChange={(marcada) =>
                onChange(marcada ? [...marcadas, vm.id] : marcadas.filter((id) => id !== vm.id))
              }
            />
            {vm.nome}
          </Label>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Sem nenhuma marcada, todas as VMs do pool recebem.</p>
    </fieldset>
  )
}

/** Como a automação é disparada e, nos tipos sem agendamento, em qual pool ela roda. */
export const CamposTipo = () => {
  const tipo = useTipo()
  const poolId = String(useWatch({ name: 'poolId' }) ?? '')
  const { data: pools = [] } = useQuery(consultas.pools)
  const semVagas = tipo === 'fila' && pools.find((p) => p.id === poolId)?.limiteFilaPorVm === 0

  return (
    <>
      <FormRadioGroup
        name="tipo"
        label="Como é disparada"
        options={TIPOS}
        variant="card"
        className="md:col-span-6"
      />
      {tipo === 'agendada' ? null : (
        <>
          <FormSelect
            name="poolId"
            label="Pool de VMs"
            options={pools.map((p) => ({ value: p.id, label: `${p.nome} (${p.vmsOnline} online)` }))}
            placeholder={pools.length ? 'Escolha' : 'Cadastre um pool antes'}
            helper={semVagas ? 'Este pool ainda não tem vagas para filas. Defina em Pools e VMs.' : undefined}
            required
            className="md:col-span-3"
          />
          <FormInput
            name="prioridade"
            label="Prioridade"
            type="number"
            min={-100}
            max={100}
            helper="De -100 a 100. Com as VMs ocupadas, a maior sai primeiro."
            className="md:col-span-3"
          />
        </>
      )}
      {tipo === 'fila' ? <VmsPermitidas poolId={poolId} /> : null}
    </>
  )
}

/** Quantas rodam juntas, por quanto tempo e o que fazer quando falham. */
export const CamposLimites = () => {
  const fila = useTipo() === 'fila'
  return (
    <>
      <h3 className="font-bold md:col-span-6">Limites e repetição</h3>
      <FormInput
        name="limite"
        label={fila ? 'Itens ao mesmo tempo' : 'Execuções ao mesmo tempo'}
        type="number"
        min={1}
        helper={
          fila
            ? 'Somando todas as VMs. Vazio: só vale o limite de cada VM, definido no pool.'
            : 'Somando todas as VMs.'
        }
        className="md:col-span-3"
      />
      <FormInput
        name="tempoLimiteMin"
        label="Tempo limite (min)"
        type="number"
        min={1}
        helper={fila ? 'Passou do tempo, o item vai para revisão. Vazio: sem limite.' : undefined}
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
      <FormInput
        name="codigosSemRetentativa"
        label="Códigos de saída que não repetem"
        placeholder="10, 20"
        helper="Para erros de negócio, que falhariam de novo."
        className="md:col-span-6"
      />
      {fila ? (
        <FormSwitch
          name="repetirInterrompida"
          label="Repetir sozinha se a VM cair ou o tempo acabar"
          helper="Desligado, o item espera a revisão de uma pessoa. Ligue só se a automação confere, antes de agir, se o item já foi feito."
          className="md:col-span-6"
        />
      ) : null}
    </>
  )
}
