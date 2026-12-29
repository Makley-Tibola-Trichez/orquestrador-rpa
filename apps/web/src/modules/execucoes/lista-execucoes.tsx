import { PaginationControls } from '@repo/global'
import { type EstadoExecucao, type Execucao, estadoExecucaoSchema } from '@repo/models'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@repo/shared'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { SeloExecucao } from '~/components/estado-execucao'
import { type Coluna, Tabela } from '~/components/tabela'
import { consultas } from '~/lib/consultas'
import { dataHora, entre, ESTADOS, origemDaExecucao } from '~/lib/formato'
import { AcaoPular } from './acao-pular'

const TODOS = 'todos'
const OPCOES = [
  { value: TODOS, label: 'Todos os estados' },
  ...estadoExecucaoSchema.options
    .filter((estado) => estado !== 'agendada')
    .map((estado) => ({ value: estado, label: ESTADOS[estado].rotulo })),
]

const ORIGENS = [
  { value: TODOS, label: 'Todas as origens' },
  { value: 'comum', label: 'Agendadas e sob demanda' },
  { value: 'fila', label: 'Itens de fila' },
]

const COMUNS: Array<Coluna<Execucao>> = [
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
        <SeloExecucao execucao={e} />
        {e.motivo ? (
          <span className="mt-1 block max-w-72 truncate text-xs text-muted-foreground" title={e.motivo}>
            {e.motivo}
          </span>
        ) : null}
      </>
    ),
  },
  { titulo: 'Previsto para', celula: (e) => dataHora(e.previstoPara) },
]
const HISTORICO: Array<Coluna<Execucao>> = [
  ...COMUNS,
  { titulo: 'Duração', celula: (e) => entre(e.iniciadaEm, e.encerradaEm) },
  { titulo: 'VM', celula: (e) => e.vm ?? '-' },
  { titulo: 'Origem', celula: origemDaExecucao },
]
const PROXIMAS: Array<Coluna<Execucao>> = [
  ...COMUNS,
  { titulo: 'Pool', celula: (e) => e.pool },
  { titulo: 'Origem', celula: origemDaExecucao },
  { titulo: 'Ações', className: 'text-right', celula: (e) => <AcaoPular execucao={e} size="sm" /> },
]

type Periodo = 'proximas' | 'historico'

/** O que já rodou e o que está registrado para os próximos dias; opcionalmente só as de uma automação. */
export const ListaExecucoes = ({ automacaoId }: { automacaoId?: string }) => {
  const [periodo, setPeriodo] = useState<Periodo>('historico')
  const proximas = periodo === 'proximas'
  const [estado, setEstado] = useState<EstadoExecucao>()
  const [origem, setOrigem] = useState(TODOS)
  const [pagina, setPagina] = useState(1)
  const [porPagina, setPorPagina] = useState(20)
  const consulta = useQuery(
    consultas.execucoes({
      automacaoId,
      periodo,
      estado: proximas ? undefined : estado,
      origem: proximas || origem === TODOS ? undefined : origem,
      pagina,
      porPagina,
    }),
  )

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        value={periodo}
        onValueChange={(valor) => {
          setPeriodo(valor as Periodo)
          setPagina(1)
        }}
      >
        <TabsList>
          <TabsTrigger value="historico">Em andamento e histórico</TabsTrigger>
          <TabsTrigger value="proximas">Próximas</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className={proximas ? 'hidden' : 'flex flex-wrap gap-3 [&>*]:w-56'}>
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
        {automacaoId ? null : (
          <Select
            items={ORIGENS}
            value={origem}
            onValueChange={(valor) => {
              setOrigem(String(valor))
              setPagina(1)
            }}
          >
            <SelectTrigger aria-label="Filtrar por origem">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ORIGENS.map((opcao) => (
                <SelectItem key={opcao.value} value={opcao.value}>
                  {opcao.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <Tabela
        consulta={consulta}
        itens={consulta.data?.itens}
        colunas={proximas ? PROXIMAS : HISTORICO}
        vazio={proximas ? 'Nada agendado para os próximos dias.' : 'Nenhuma execução encontrada.'}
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
