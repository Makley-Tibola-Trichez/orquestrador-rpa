import { PaginationControls } from '@repo/global'
import { type EstadoExecucao, type Execucao, estadoExecucaoSchema } from '@repo/models'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@repo/shared'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { SeloEstado } from '~/components/estado-execucao'
import { type Coluna, Tabela } from '~/components/tabela'
import { consultas } from '~/lib/consultas'
import { dataHora, entre, ESTADOS } from '~/lib/formato'

const TODOS = 'todos'
const OPCOES = [
  { value: TODOS, label: 'Todos os estados' },
  ...estadoExecucaoSchema.options.map((estado) => ({ value: estado, label: ESTADOS[estado].rotulo })),
]

const COLUNAS: Array<Coluna<Execucao>> = [
  {
    titulo: 'Execução',
    celula: (e) => (
      <Link to="/execucoes/$id" params={{ id: e.id }} className="font-semibold hover:underline">
        {e.automacao}
        <span className="block font-normal text-muted-foreground">{e.agendamento}</span>
      </Link>
    ),
  },
  {
    titulo: 'Estado',
    celula: (e) => (
      <>
        <SeloEstado estado={e.estado} />
        {e.motivo ? (
          <span className="mt-1 block max-w-72 truncate text-xs text-muted-foreground" title={e.motivo}>
            {e.motivo}
          </span>
        ) : null}
      </>
    ),
  },
  { titulo: 'Previsto para', celula: (e) => dataHora(e.previstoPara) },
  { titulo: 'Duração', celula: (e) => entre(e.iniciadaEm, e.encerradaEm) },
  { titulo: 'VM', celula: (e) => e.vm ?? '-' },
  { titulo: 'Origem', celula: (e) => (e.origem === 'manual' ? `Manual: ${e.criadaPor}` : 'Agendada') },
]

/** Execuções com filtro por estado; opcionalmente só as de uma automação. */
export const ListaExecucoes = ({ automacaoId }: { automacaoId?: string }) => {
  const [estado, setEstado] = useState<EstadoExecucao>()
  const [pagina, setPagina] = useState(1)
  const [porPagina, setPorPagina] = useState(20)
  const consulta = useQuery(consultas.execucoes({ automacaoId, estado, pagina, porPagina }))

  return (
    <div className="flex flex-col gap-4">
      <div className="w-56">
        <Select
          items={OPCOES}
          value={estado ?? TODOS}
          onValueChange={(valor) => {
            setEstado(estadoExecucaoSchema.safeParse(valor).data)
            setPagina(1)
          }}
        >
          <SelectTrigger aria-label="Filtrar por estado">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {OPCOES.map((opcao) => (
              <SelectItem key={opcao.value} value={opcao.value}>
                {opcao.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Tabela
        consulta={consulta}
        itens={consulta.data?.itens}
        colunas={COLUNAS}
        vazio="Nenhuma execução encontrada."
      />
      {consulta.data && consulta.data.total > 0 ? (
        <PaginationControls
          pageIndex={pagina - 1}
          pageCount={Math.ceil(consulta.data.total / porPagina)}
          pageSize={porPagina}
          pageSizeOptions={[20, 50, 100]}
          onPageChange={(indice) => setPagina(indice + 1)}
          onPageSizeChange={(tamanho) => {
            setPorPagina(tamanho)
            setPagina(1)
          }}
        />
      ) : null}
    </div>
  )
}
