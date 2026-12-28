import { type Agendamento, type PreviaExecucao, pularDiaSchema } from '@repo/models'
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@repo/shared'
import { Form, FormInput, FormTextarea, useZodForm } from '@repo/shared/form'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { DialogFormulario } from '~/components/dialog-formulario'
import { useAcao } from '~/hooks/use-acao'
import { api } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { hoje } from '~/lib/formato'
import { parametrosTextoSchema } from './agendamento.form'
import { Previa } from './previa'

const executarFormSchema = z.object({ parametros: parametrosTextoSchema })

const useHojeBloqueado = (a: Agendamento) => {
  const { data: calendarios = [] } = useQuery(consultas.calendarios)
  const calendario = calendarios.find((c) => c.id === a.calendarioId)
  const dia = hoje(a.fuso)
  const semana = new Date(`${dia}T12:00:00Z`).getUTCDay()
  if (!calendario) return undefined
  const feriado = calendario.dias.find((d) => d.dia === dia)
  if (feriado) return feriado.descricao || 'dia não útil'
  return calendario.bloqueiaFimDeSemana && (semana === 0 || semana === 6) ? 'fim de semana' : undefined
}

export const DialogExecutar = ({ agendamento, fechar }: { agendamento: Agendamento; fechar: () => void }) => {
  const navegar = useNavigate()
  const bloqueio = useHojeBloqueado(agendamento)
  return (
    <DialogFormulario
      titulo={`Executar ${agendamento.nome} agora`}
      schema={executarFormSchema}
      valores={{ parametros: JSON.stringify(agendamento.parametros, null, 2) }}
      salvar={async (dados) => {
        const { id } = await api.post<{ id: string }>(`agendamentos/${agendamento.id}/executar`, dados)
        await navegar({ to: '/execucoes/$id', params: { id } })
      }}
      recursos={['execucoes', 'automacoes', 'painel']}
      sucesso="Execução na fila."
      rotuloSalvar="Executar"
      fechar={fechar}
    >
      {bloqueio ? (
        <Alert variant="warning" className="md:col-span-6">
          <AlertDescription>
            Hoje é {bloqueio} neste calendário. A execução manual vai rodar mesmo assim.
          </AlertDescription>
        </Alert>
      ) : null}
      <FormTextarea
        name="parametros"
        label="Parâmetros desta execução (JSON)"
        spellCheck={false}
        className="font-mono md:col-span-6"
      />
    </DialogFormulario>
  )
}

export const DialogProximas = ({ agendamento, fechar }: { agendamento: Agendamento; fechar: () => void }) => {
  const { data = [] } = useQuery(consultas.previa(agendamento.id))
  const form = useZodForm({ schema: pularDiaSchema, defaultValues: { dia: '', motivo: '' } })
  const caminho = `agendamentos/${agendamento.id}/dias-pulados`
  const pular = useAcao((dados: z.output<typeof pularDiaSchema>) => api.post(caminho, dados), {
    recursos: ['agendamentos'],
    sucesso: 'Dia pulado.',
    aoConcluir: () => form.reset(),
  })
  const voltar = useAcao((dia: string) => api.delete(`${caminho}/${dia}`), {
    recursos: ['agendamentos'],
    sucesso: 'O dia volta a rodar.',
  })
  const pularUma = useAcao((id: string) => api.post(`execucoes/${id}/pular`, {}), {
    recursos: ['agendamentos', 'execucoes'],
    sucesso: 'Execução pulada.',
  })
  const voltarUma = useAcao((id: string) => api.delete(`execucoes/${id}/pular`), {
    recursos: ['agendamentos', 'execucoes'],
    sucesso: 'A execução volta a rodar.',
  })
  const acao = (item: PreviaExecucao) => {
    const { execucaoId } = item
    if (execucaoId) {
      const { rotulo, mutacao } =
        item.situacao === 'pulada'
          ? { rotulo: 'Desfazer', mutacao: voltarUma }
          : { rotulo: 'Pular', mutacao: pularUma }
      return (
        <Button
          size="sm"
          variant="ghost"
          disabled={mutacao.isPending}
          onClick={() => mutacao.mutate(execucaoId)}
        >
          {rotulo}
        </Button>
      )
    }
    if (item.puladaManualmente)
      return (
        <Button size="sm" variant="ghost" disabled={voltar.isPending} onClick={() => voltar.mutate(item.dia)}>
          Desfazer
        </Button>
      )
    if (item.situacao !== 'executa') return null
    return (
      <Button
        size="sm"
        variant="ghost"
        onClick={() => form.setValue('dia', item.dia, { shouldValidate: true })}
      >
        Pular o dia
      </Button>
    )
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && fechar()}>
      <DialogContent className="max-w-170">
        <DialogHeader>
          <DialogTitle>Próximas execuções de {agendamento.nome}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-5">
          <Previa itens={data} fuso={agendamento.fuso} acao={acao} />
          <Form form={form} onSubmit={(dados) => pular.mutate(dados)} className="grid gap-4 md:grid-cols-6">
            <h3 className="font-bold md:col-span-6">Pular um dia inteiro</h3>
            <FormInput name="dia" label="Dia" type="date" required className="md:col-span-2" />
            <FormInput
              name="motivo"
              label="Motivo"
              placeholder="Manutenção do sistema"
              className="md:col-span-4"
            />
            <Button type="submit" variant="outline" loading={pular.isPending} className="md:col-span-2">
              Pular este dia
            </Button>
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
