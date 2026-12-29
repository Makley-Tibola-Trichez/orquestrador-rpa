import { PageHeader, PaginationControls } from '@repo/global'
import { type EstadoItem, estadoItemSchema, ESTADOS_ITEM, type ItemFila } from '@repo/models'
import {
  Alert,
  AlertDescription,
  Button,
  buttonVariants,
  SearchInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@repo/shared'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Pause, Play, Plus } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { SeloItem } from '~/components/estado-execucao'
import { type Coluna, Tabela } from '~/components/tabela'
import { useAcao } from '~/hooks/use-acao'
import { api } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { dataHora, ESTADOS_DO_ITEM } from '~/lib/formato'
import { DialogItem } from './dialog-item'
import { DialogRegistrar } from './dialog-registrar'

const TODOS = 'todos'

interface TelaFilaProps {
  id: string
  /** Item aberto, que fica no endereço para poder ser compartilhado. */
  itemId?: string
  abrirItem: (itemId: string | undefined) => void
}

const montarColunas = (abrir: TelaFilaProps['abrirItem']): Array<Coluna<ItemFila>> => [
  {
    titulo: 'Referência',
    celula: (i) => (
      <button
        type="button"
        className="max-w-80 truncate font-semibold hover:underline"
        onClick={() => abrir(i.id)}
      >
        {i.referencia}
      </button>
    ),
  },
  {
    titulo: 'Estado',
    celula: (i) => (
      <>
        <SeloItem estado={i.estado} />
        {i.motivo ? (
          <span className="mt-1 block max-w-72 truncate text-xs text-muted-foreground" title={i.motivo}>
            {i.motivo}
          </span>
        ) : null}
      </>
    ),
  },
  { titulo: 'Prioridade', celula: (i) => i.prioridade },
  { titulo: 'Tentativas', celula: (i) => i.tentativas },
  { titulo: 'Registrado em', celula: (i) => dataHora(i.criadoEm) },
  { titulo: 'Encerrado em', celula: (i) => dataHora(i.encerradoEm) },
]

export const TelaFila = ({ id, itemId, abrirItem }: TelaFilaProps) => {
  const { data: fila } = useSuspenseQuery(consultas.fila(id))
  const [estado, setEstado] = useState<EstadoItem>()
  const [busca, setBusca] = useState('')
  const [pagina, setPagina] = useState(1)
  const [porPagina, setPorPagina] = useState(20)
  const [registrando, setRegistrando] = useState(false)
  const referencia = useDeferredValue(busca.trim()) || undefined
  const consulta = useQuery(consultas.itens(id, { estado, referencia, pagina, porPagina }))
  const pausar = useAcao((acao: 'pausar' | 'retomar') => api.post(`filas/${id}/${acao}`), {
    recursos: ['filas'],
  })
  const opcoes = [
    { value: TODOS, label: 'Todos os estados' },
    ...ESTADOS_ITEM.map((valor) => ({
      value: valor,
      label: `${ESTADOS_DO_ITEM[valor].rotulo} (${fila.contagem[valor].toLocaleString('pt-BR')})`,
    })),
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={fila.nome}
        description={`Pool ${fila.pool}`}
        breadcrumb={['Filas', fila.nome]}
        actions={
          <>
            <Link to="/automacoes/$id" params={{ id }} className={buttonVariants({ variant: 'outline' })}>
              Ver automação
            </Link>
            <Button
              variant="outline"
              loading={pausar.isPending}
              onClick={() => pausar.mutate(fila.pausada ? 'retomar' : 'pausar')}
            >
              {fila.pausada ? <Play aria-hidden /> : <Pause aria-hidden />}
              {fila.pausada ? 'Retomar' : 'Pausar'}
            </Button>
            <Button onClick={() => setRegistrando(true)}>
              <Plus aria-hidden /> Registrar item
            </Button>
          </>
        }
      />
      {fila.impedimento ? (
        <Alert variant="warning">
          <AlertDescription>Nenhum item novo começa: {fila.impedimento}.</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <div className="w-56">
          <Select
            items={opcoes}
            value={estado ?? TODOS}
            onValueChange={(valor) => {
              setEstado(estadoItemSchema.safeParse(valor).data)
              setPagina(1)
            }}
          >
            <SelectTrigger aria-label="Filtrar por estado">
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
        <div className="w-full max-w-sm">
          <SearchInput
            aria-label="Buscar pela referência"
            placeholder="Começo da referência"
            value={busca}
            onChange={(evento) => {
              setBusca(evento.target.value)
              setPagina(1)
            }}
          />
        </div>
      </div>
      <Tabela
        consulta={consulta}
        itens={consulta.data?.itens}
        colunas={montarColunas(abrirItem)}
        vazio={estado || referencia ? 'Nada encontrado.' : 'Nenhum item registrado.'}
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
      {registrando ? <DialogRegistrar fila={fila} fechar={() => setRegistrando(false)} /> : null}
      {itemId ? (
        <DialogItem key={itemId} fila={fila} id={itemId} fechar={() => abrirItem(undefined)} />
      ) : null}
    </div>
  )
}
