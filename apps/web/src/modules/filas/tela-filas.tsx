import { PageHeader } from '@repo/global'
import type { Fila } from '@repo/models'
import { Badge } from '@repo/shared'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type Coluna, Tabela } from '~/components/tabela'
import { consultas } from '~/lib/consultas'
import { dataHora } from '~/lib/formato'

const numero = (valor: number) => valor.toLocaleString('pt-BR')

const COLUNAS: Array<Coluna<Fila>> = [
  {
    titulo: 'Fila',
    celula: (f) => (
      <Link to="/filas/$id" params={{ id: f.id }} className="font-semibold hover:underline">
        {f.nome}
        <span className="block font-normal text-muted-foreground">{f.pool}</span>
      </Link>
    ),
  },
  {
    titulo: 'Situação',
    celula: (f) => (
      <>
        {f.impedimento ? (
          <Badge variant="tagWarning">{f.pausada ? 'Pausada' : 'Parada'}</Badge>
        ) : (
          <Badge variant="tagSuccess">Atendendo</Badge>
        )}
        {f.impedimento ? (
          <span className="mt-1 block text-xs text-muted-foreground">{f.impedimento}</span>
        ) : null}
      </>
    ),
  },
  { titulo: 'Esperando', celula: (f) => numero(f.contagem.recebido + f.contagem.disponivel) },
  { titulo: 'Em andamento', celula: (f) => numero(f.contagem.em_andamento) },
  {
    titulo: 'Para conferir',
    celula: (f) => {
      const total = f.contagem.em_revisao + f.contagem.falhou
      return total > 0 ? <Badge variant="tagDestructive">{numero(total)}</Badge> : '0'
    },
  },
  { titulo: 'Concluídos', celula: (f) => numero(f.contagem.concluido) },
  { titulo: 'Mais antigo esperando', celula: (f) => dataHora(f.maisAntigoEm) },
]

export const TelaFilas = () => {
  const consulta = useQuery(consultas.filas)
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Filas" description="Cada automação do tipo Fila tem a sua" />
      <Tabela
        consulta={consulta}
        itens={consulta.data}
        colunas={COLUNAS}
        vazio="Nenhuma fila. Crie uma automação do tipo Fila."
      />
    </div>
  )
}
