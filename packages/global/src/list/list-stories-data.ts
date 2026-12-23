export interface Contato {
  id: number
  nome: string
  descricao: string
  situacao: 'ativo' | 'pendente'
}

const descricoes = [
  'Cliente desde 2021.',
  'Prefere contato por e-mail e costuma pedir segunda via de nota fiscal no fechamento do mês.',
  'Sem observações.',
  'Revenda no interior do estado, com três filiais e emissão diária de notas. Pedir sempre confirmação por telefone antes de cancelar.',
]

/** Itens de exemplo com descrições de tamanhos diferentes: as alturas das linhas variam. */
export const gerarContatos = (inicio: number, quantidade: number): Contato[] =>
  Array.from({ length: quantidade }, (_, i) => {
    const id = inicio + i + 1
    return {
      id,
      nome: `Contato ${id}`,
      descricao: descricoes[id % descricoes.length] ?? '',
      situacao: id % 3 === 0 ? 'pendente' : 'ativo',
    }
  })
