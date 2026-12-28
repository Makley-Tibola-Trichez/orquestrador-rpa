import type { Execucao } from '@repo/models'
import { Button } from '@repo/shared'
import { foiPulada } from '~/components/estado-execucao'
import { useAcao } from '~/hooks/use-acao'
import { api } from '~/lib/api'

const RECURSOS = ['execucoes', 'agendamentos', 'automacoes', 'painel']

export const podePular = (e: Execucao) => e.estado === 'agendada'

/** Pula uma execução futura, ou desfaz o pulo enquanto a hora não chega. */
export const AcaoPular = ({ execucao, size }: { execucao: Execucao; size?: 'sm' }) => {
  const caminho = `execucoes/${execucao.id}/pular`
  const pular = useAcao(() => api.post(caminho, {}), { recursos: RECURSOS, sucesso: 'Execução pulada.' })
  const desfazer = useAcao(() => api.delete(caminho), {
    recursos: RECURSOS,
    sucesso: 'A execução volta a rodar.',
  })
  if (podePular(execucao))
    return (
      <Button size={size} variant="outline" loading={pular.isPending} onClick={() => pular.mutate(undefined)}>
        Pular
      </Button>
    )
  if (!foiPulada(execucao)) return null
  return (
    <Button
      size={size}
      variant="ghost"
      loading={desfazer.isPending}
      onClick={() => desfazer.mutate(undefined)}
    >
      Desfazer
    </Button>
  )
}
