import { ConfirmDialog, PageHeader } from '@repo/global'
import { ehFinal } from '@repo/models'
import {
  Alert,
  AlertDescription,
  Button,
  buttonVariants,
  Progress,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@repo/shared'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { foiPulada, SeloExecucao } from '~/components/estado-execucao'
import { useAcao } from '~/hooks/use-acao'
import { api } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { dataHora, entre, ESTADOS, origemDaExecucao } from '~/lib/formato'
import { AcaoPular, podePular } from './acao-pular'
import { VisorLogs } from './visor-logs'

export const TelaExecucao = ({ id }: { id: string }) => {
  const { data: e } = useSuspenseQuery(consultas.execucao(id))
  const navegar = useNavigate()
  const [cancelando, setCancelando] = useState(false)
  const [escolhida, setEscolhida] = useState<string>()
  const cancelar = useAcao(() => api.post(`execucoes/${id}/cancelar`), {
    recursos: ['execucoes'],
    aoConcluir: () => setCancelando(false),
  })
  const reexecutar = useAcao(() => api.post<{ id: string }>(`execucoes/${id}/reexecutar`), {
    recursos: ['execucoes'],
    sucesso: 'Nova execução na fila.',
    aoConcluir: (nova) => void navegar({ to: '/execucoes/$id', params: { id: nova.id } }),
  })
  const final = ehFinal(e.estado)
  const futura = podePular(e) || foiPulada(e)
  const tentativa = e.tentativas.find((t) => t.id === escolhida) ?? e.tentativas.at(-1)
  // A mais recente no topo. Sem escolha, a tela acompanha a última, mesmo que surja outra
  const opcoes = e.tentativas.toReversed().map((t) => ({ value: t.id, label: `Tentativa ${t.numero}` }))
  const dados: Array<[string, string]> = [
    ['Previsto para', dataHora(e.previstoPara)],
    ['Início', dataHora(e.iniciadaEm)],
    ['Duração', entre(e.iniciadaEm, e.encerradaEm)],
    ['Pool e VM', `${e.pool} · ${e.vm ?? 'sem VM'}`],
    ['Origem', origemDaExecucao(e)],
    ['Itens tratados', e.itens?.toLocaleString('pt-BR') ?? '-'],
    ['Código de saída', String(tentativa?.codigoSaida ?? '-')],
    ['Versão do código', tentativa?.commit?.slice(0, 8) ?? '-'],
    ['ID', e.id],
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={e.automacao}
        description={e.agendamento}
        breadcrumb={['Execuções', dataHora(e.previstoPara)]}
        actions={
          <>
            <Link
              to="/automacoes/$id"
              params={{ id: e.automacaoId }}
              className={buttonVariants({ variant: 'outline' })}
            >
              Ver automação
            </Link>
            {e.itemId ? (
              <Link
                to="/filas/$id"
                params={{ id: e.automacaoId }}
                search={{ item: e.itemId }}
                className={buttonVariants({ variant: 'outline' })}
              >
                Ver item
              </Link>
            ) : null}
            {futura ? <AcaoPular execucao={e} /> : null}
            {final && !futura && !e.itemId ? (
              <Button loading={reexecutar.isPending} onClick={() => reexecutar.mutate(undefined)}>
                Executar de novo
              </Button>
            ) : null}
            {final || futura ? null : (
              <Button
                variant="danger"
                disabled={e.estado === 'cancelando'}
                onClick={() => setCancelando(true)}
              >
                Cancelar execução
              </Button>
            )}
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <SeloExecucao execucao={e} />
        {e.fase ? <span>Fase: {e.fase}</span> : null}
        {e.progresso !== null && !final ? (
          <div className="flex w-56 items-center gap-2">
            <Progress value={e.progresso} aria-label="Progresso" /> {e.progresso}%
          </div>
        ) : null}
      </div>
      {e.motivo ? (
        <Alert
          variant={['falhou', 'tempo_esgotado', 'interrompida'].includes(e.estado) ? 'destructive' : 'info'}
        >
          <AlertDescription className="whitespace-pre-wrap">{e.motivo}</AlertDescription>
        </Alert>
      ) : null}
      <dl className="grid gap-4 rounded-card bg-card p-5 shadow-low sm:grid-cols-2 lg:grid-cols-4">
        {dados.map(([rotulo, valor]) => (
          <div key={rotulo} className="min-w-0">
            <dt className="text-muted-foreground">{rotulo}</dt>
            <dd className="font-semibold break-words">{valor}</dd>
          </div>
        ))}
      </dl>
      {tentativa && opcoes.length > 1 ? (
        <div className="w-56">
          <Select
            items={opcoes}
            value={tentativa.id}
            onValueChange={(valor) =>
              setEscolhida(valor === e.tentativas.at(-1)?.id ? undefined : String(valor))
            }
          >
            <SelectTrigger aria-label="Escolher a tentativa">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {opcoes.map((opcao) => (
                <SelectItem key={opcao.value} value={opcao.value}>
                  {opcao.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
      {tentativa ? (
        <VisorLogs
          key={tentativa.id}
          execucaoId={id}
          tentativaId={tentativa.id}
          aoVivo={!tentativa.encerradaEm}
        />
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-card bg-card p-5 shadow-low">
          <h2 className="mb-3 text-base font-bold">Histórico</h2>
          <ol className="flex flex-col gap-2">
            {e.transicoes.map((t) => (
              <li key={`${t.em}-${t.para}`}>
                <span className="text-muted-foreground">{dataHora(t.em)}</span> {ESTADOS[t.para].rotulo}
                {t.motivo ? `: ${t.motivo}` : ''}
                {t.autor.includes('@') ? ` (${t.autor})` : ''}
              </li>
            ))}
          </ol>
        </section>
        <section className="min-w-0 rounded-card bg-card p-5 shadow-low">
          <h2 className="mb-3 text-base font-bold">Parâmetros</h2>
          <pre className="overflow-x-auto font-mono text-xs">{JSON.stringify(e.parametros, null, 2)}</pre>
        </section>
      </div>
      {cancelando ? (
        <ConfirmDialog
          title="Cancelar esta execução?"
          description="O programa será encerrado na VM. O que ele já fez em outros sistemas não é desfeito."
          confirmLabel="Cancelar execução"
          cancelLabel="Voltar"
          loading={cancelar.isPending}
          onConfirm={() => cancelar.mutate(undefined)}
          onClose={() => setCancelando(false)}
        />
      ) : null}
    </div>
  )
}
