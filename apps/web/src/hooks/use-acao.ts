import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '~/lib/sonner'

/** Ação de um botão: chama a API, atualiza as listas afetadas e avisa o resultado. */
export const useAcao = <E, S>(
  acao: (entrada: E) => Promise<S>,
  {
    recursos,
    sucesso,
    aoConcluir,
  }: { recursos: string[]; sucesso?: string; aoConcluir?: (saida: S) => void },
) => {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: acao,
    onSuccess: async (saida) => {
      if (sucesso) toast.success(sucesso)
      aoConcluir?.(saida)
      await Promise.all(recursos.map((recurso) => cliente.invalidateQueries({ queryKey: [recurso] })))
    },
    onError: (erro) => toast.error(erro.message),
  })
}
