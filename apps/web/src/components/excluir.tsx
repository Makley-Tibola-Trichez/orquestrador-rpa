import { ConfirmDialog } from '@repo/global'
import { useAcao } from '~/hooks/use-acao'
import { api } from '~/lib/api'

interface ExcluirProps {
  recurso: string
  item: { id: string; nome: string }
  descricao?: string
  fechar: () => void
  aoExcluir?: () => void
}

export const Excluir = ({ recurso, item, descricao, fechar, aoExcluir }: ExcluirProps) => {
  const excluir = useAcao(() => api.delete(`${recurso}/${item.id}`), {
    recursos: [recurso, 'painel'],
    sucesso: 'Excluído.',
    aoConcluir: () => {
      fechar()
      aoExcluir?.()
    },
  })
  return (
    <ConfirmDialog
      title={`Excluir ${item.nome}?`}
      description={descricao ?? 'Esta ação não pode ser desfeita.'}
      confirmLabel="Excluir"
      loading={excluir.isPending}
      onConfirm={() => excluir.mutate(undefined)}
      onClose={fechar}
    />
  )
}
