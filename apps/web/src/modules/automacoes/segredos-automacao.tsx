import { Checkbox, Label } from '@repo/shared'
import { useQuery } from '@tanstack/react-query'
import { useAcao } from '~/hooks/use-acao'
import { api } from '~/lib/api'
import { consultas } from '~/lib/consultas'

/** Escolhe quais segredos a automação recebe. As variáveis comuns vão para todas. */
export const SegredosAutomacao = ({ id }: { id: string }) => {
  const { data: segredos = [] } = useQuery(consultas.segredos)
  const { data: vinculados } = useQuery(consultas.segredosDaAutomacao(id))
  const vincular = useAcao((segredoIds: string[]) => api.put(`automacoes/${id}/segredos`, { segredoIds }), {
    recursos: ['automacoes'],
    sucesso: 'Segredos atualizados.',
  })
  if (!vinculados) return null

  return (
    <section className="flex flex-col gap-4 rounded-card bg-card p-5 shadow-low">
      <p className="text-muted-foreground">
        Os marcados chegam ao programa como variáveis de ambiente e são ocultados do log.
      </p>
      {segredos.length === 0 ? <p>Cadastre segredos em “Variáveis e segredos”.</p> : null}
      {segredos.map((segredo) => (
        <Label key={segredo.id} className="flex items-center gap-3 font-mono">
          <Checkbox
            checked={vinculados.includes(segredo.id)}
            disabled={vincular.isPending}
            onCheckedChange={(marcado) =>
              vincular.mutate(
                marcado
                  ? [...vinculados, segredo.id]
                  : vinculados.filter((vinculado) => vinculado !== segredo.id),
              )
            }
          />
          {segredo.nome}
        </Label>
      ))}
    </section>
  )
}
