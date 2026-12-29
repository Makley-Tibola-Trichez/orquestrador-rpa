import type { Agendamento, PreviaExecucao } from '@repo/models'
import { Button } from '@repo/shared'
import { FormInput, FormRadioGroup, FormSelect, FormSwitch, FormTextarea } from '@repo/shared/form'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { DialogFormulario } from '~/components/dialog-formulario'
import { api, salvarEm } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { NENHUM } from '~/lib/opcoes'
import { agendamentoFormSchema, valoresIniciais } from './agendamento.form'
import { Previa } from './previa'

const TIPOS = [
  { value: 'cron', label: 'Horário fixo', description: 'Dias e horas definidos por uma expressão cron.' },
  { value: 'intervalo', label: 'Intervalo', description: 'A cada tantos minutos.' },
  { value: 'unica', label: 'Uma única vez', description: 'Roda na data e hora escolhidas e não repete.' },
  { value: 'manual', label: 'Só manual', description: 'Roda apenas quando alguém mandar.' },
]
const CRONS = [
  { rotulo: 'Dias úteis às 8h', cron: '0 8 * * 1-5' },
  { rotulo: 'Todo dia às 6h', cron: '0 6 * * *' },
  { rotulo: 'De hora em hora', cron: '0 * * * *' },
  { rotulo: 'Dia 1 às 7h', cron: '0 7 1 * *' },
]
const FUSOS = Intl.supportedValuesOf('timeZone').map((fuso) => ({
  value: fuso,
  label: fuso.replaceAll('_', ' '),
}))
const ID_VAZIO = '00000000-0000-0000-0000-000000000000'
const ESPERA_PREVIA_MS = 400

const PreviaDoFormulario = () => {
  const valores = useWatch()
  // O nome, a automação e o pool não mudam as datas: a prévia aparece antes de preenchê-los
  const leitura = agendamentoFormSchema.safeParse({
    ...valores,
    nome: '-',
    automacaoId: ID_VAZIO,
    poolId: ID_VAZIO,
  })
  const regra = leitura.success ? JSON.stringify(leitura.data) : ''
  const [estavel, setEstavel] = useState(regra)
  useEffect(() => {
    const espera = setTimeout(() => setEstavel(regra), ESPERA_PREVIA_MS)
    return () => clearTimeout(espera)
  }, [regra])
  const { data, error } = useQuery({
    queryKey: ['previa', estavel],
    queryFn: () => api.post<PreviaExecucao[]>('agendamentos/previa', JSON.parse(estavel)),
    enabled: estavel !== '',
    placeholderData: keepPreviousData,
    retry: false,
  })
  const fuso = leitura.data?.fuso
  if (valores.tipo === 'manual') return null

  return (
    <section className="md:col-span-6">
      <h3 className="mb-1 font-bold">Próximas execuções</h3>
      {error ? <p className="text-destructive">{error.message}</p> : null}
      {!error && data && fuso ? <Previa itens={data.slice(0, 5)} fuso={fuso} /> : null}
      {!data && !error ? (
        <p className="text-muted-foreground">Preencha os campos para ver as datas.</p>
      ) : null}
    </section>
  )
}

const CamposDoTipo = () => {
  const { setValue } = useFormContext()
  const tipo: unknown = useWatch({ name: 'tipo' })
  if (tipo === 'cron')
    return (
      <div className="flex flex-col gap-2 md:col-span-6">
        <FormInput
          name="cron"
          label="Expressão cron"
          helper="Minuto, hora, dia do mês, mês e dia da semana."
          required
        />
        <div className="flex flex-wrap gap-2">
          {CRONS.map(({ rotulo, cron }) => (
            <Button
              key={cron}
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setValue('cron', cron, { shouldValidate: true, shouldDirty: true })}
            >
              {rotulo}
            </Button>
          ))}
        </div>
      </div>
    )
  if (tipo === 'intervalo')
    return (
      <>
        <FormInput
          name="intervaloMin"
          label="Repetir a cada (min)"
          type="number"
          min={1}
          required
          className="md:col-span-3"
        />
        <FormInput
          name="inicioLocal"
          label="Contar a partir de"
          type="datetime-local"
          helper="Em branco, conta a partir de agora."
          className="md:col-span-3"
        />
      </>
    )
  if (tipo === 'unica')
    return (
      <FormInput
        name="inicioLocal"
        label="Data e hora"
        type="datetime-local"
        required
        className="md:col-span-6"
      />
    )
  return null
}

const CamposAutomaticos = () => {
  const { data: calendarios = [] } = useQuery(consultas.calendarios)
  const [tipo, calendarioId] = useWatch({ name: ['tipo', 'calendarioId'] }) as unknown[]
  if (tipo === 'manual') return null
  return (
    <>
      <FormSelect name="fuso" label="Fuso horário" options={FUSOS} className="md:col-span-3" />
      <FormSelect
        name="calendarioId"
        label="Calendário de dias não úteis"
        options={[
          { value: NENHUM, label: 'Nenhum: roda todos os dias' },
          ...calendarios.map((c) => ({ value: c.id, label: c.nome })),
        ]}
        className="md:col-span-3"
      />
      {calendarioId === NENHUM ? null : (
        <>
          <FormSelect
            name="acaoDiaBloqueado"
            label="Se cair num dia não útil"
            options={[
              { value: 'pular', label: 'Pular' },
              { value: 'adiar', label: 'Adiar para o próximo dia útil' },
            ]}
            className="md:col-span-3"
          />
          <FormSwitch
            name="pularVespera"
            label="Tratar a véspera de dia não útil do mesmo jeito"
            className="md:col-span-3"
          />
        </>
      )}
      <FormSelect
        name="sobreposicao"
        label="Se a anterior ainda estiver rodando"
        options={[
          { value: 'ignorar_nova', label: 'Não rodar a nova' },
          { value: 'enfileirar', label: 'Esperar a anterior terminar' },
          { value: 'cancelar_anterior', label: 'Cancelar a anterior' },
          { value: 'simultanea', label: 'Rodar junto, até o limite da automação' },
        ]}
        className="md:col-span-3"
      />
      <FormSelect
        name="politicaPerdidas"
        label="Se o servidor estava fora do ar"
        options={[
          { value: 'so_ultima', label: 'Rodar só a última perdida' },
          { value: 'executar_todas', label: 'Rodar todas as perdidas' },
          { value: 'ignorar', label: 'Não rodar as perdidas' },
        ]}
        className="md:col-span-3"
      />
      <FormInput
        name="toleranciaMin"
        label="Atraso máximo aceito (min)"
        type="number"
        min={1}
        helper="Depois disso, a execução é descartada."
        className="md:col-span-3"
      />
    </>
  )
}

interface DialogAgendamentoProps {
  editando?: Agendamento
  automacaoId?: string
  fechar: () => void
}

export const DialogAgendamento = ({ editando, automacaoId, fechar }: DialogAgendamentoProps) => {
  const { data: automacoes = [] } = useQuery(consultas.automacoes)
  const { data: pools = [] } = useQuery(consultas.pools)

  return (
    <DialogFormulario
      titulo={editando ? 'Editar agendamento' : 'Novo agendamento'}
      schema={agendamentoFormSchema}
      valores={valoresIniciais(editando, automacaoId)}
      salvar={salvarEm('agendamentos', editando?.id)}
      recursos={['agendamentos', 'automacoes', 'execucoes', 'painel']}
      fechar={fechar}
    >
      <FormInput name="nome" label="Nome" required className="md:col-span-6" />
      <FormSelect
        name="automacaoId"
        label="Automação"
        options={automacoes.filter((a) => a.tipo === 'agendada').map((a) => ({ value: a.id, label: a.nome }))}
        placeholder="Escolha"
        disabled={Boolean(automacaoId ?? editando)}
        required
        className="md:col-span-3"
      />
      <FormSelect
        name="poolId"
        label="Pool de VMs"
        options={pools.map((p) => ({ value: p.id, label: `${p.nome} (${p.vmsOnline} online)` }))}
        placeholder={pools.length ? 'Escolha' : 'Cadastre um pool antes'}
        required
        className="md:col-span-3"
      />
      <FormRadioGroup
        name="tipo"
        label="Quando roda"
        options={TIPOS}
        variant="card"
        className="md:col-span-6"
      />
      <CamposDoTipo />
      <CamposAutomaticos />
      <FormInput
        name="prioridade"
        label="Prioridade"
        type="number"
        min={-100}
        max={100}
        helper="De -100 a 100. Com as VMs ocupadas, a maior sai primeiro."
        className="md:col-span-3"
      />
      <FormTextarea
        name="parametros"
        label="Parâmetros (JSON)"
        helper="Chegam ao programa no arquivo indicado por RPA_PARAMETROS_ARQUIVO."
        spellCheck={false}
        className="font-mono md:col-span-6"
      />
      <FormSwitch name="ativo" label="Ativo" className="md:col-span-6" />
      <PreviaDoFormulario />
    </DialogFormulario>
  )
}
