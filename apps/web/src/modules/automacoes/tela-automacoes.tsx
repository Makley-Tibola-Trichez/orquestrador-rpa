import { PageHeader } from '@repo/global'
import type { AutomacaoResumo } from '@repo/models'
import { Badge, Button, SearchInput } from '@repo/shared'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { type Coluna, Tabela } from '~/components/tabela'
import { consultas } from '~/lib/consultas'
import { dataHora, TIPOS } from '~/lib/formato'
import { DialogAutomacao } from './dialog-automacao'

export const Situacao = ({ a }: { a: AutomacaoResumo }) => {
  const parada = a.rodando + a.naFila + a.atrasadas === 0
  return (
    <div className="flex flex-wrap gap-1">
      {a.ativo ? null : <Badge variant="tagMuted">Inativa</Badge>}
      {a.comando ? null : <Badge variant="tagDestructive">Sem comando</Badge>}
      {a.vms === 0 ? <Badge variant="tagDestructive">Sem VM</Badge> : null}
      {a.rodando > 0 ? <Badge variant="tagSuccess">{a.rodando} rodando</Badge> : null}
      {a.demorando > 0 ? <Badge variant="tagWarning">{a.demorando} demorando</Badge> : null}
      {a.naFila > 0 ? <Badge variant="tag">{a.naFila} na fila</Badge> : null}
      {a.atrasadas > 0 ? <Badge variant="tagWarning">{a.atrasadas} em atraso</Badge> : null}
      {a.ativo && a.vms > 0 && parada ? <Badge variant="tagMuted">Parada</Badge> : null}
    </div>
  )
}

const COLUNAS: Array<Coluna<AutomacaoResumo>> = [
  {
    titulo: 'Automação',
    celula: (a) => (
      <Link to="/automacoes/$id" params={{ id: a.id }} className="font-semibold hover:underline">
        {a.nome}
      </Link>
    ),
  },
  { titulo: 'Situação', celula: (a) => <Situacao a={a} /> },
  { titulo: 'Tipo', celula: (a) => TIPOS[a.tipo] },
  { titulo: 'Área', celula: (a) => a.area },
  { titulo: 'Processo', celula: (a) => a.processo },
  { titulo: 'Próxima execução', celula: (a) => dataHora(a.proximaEm) },
]

export const TelaAutomacoes = () => {
  const consulta = useQuery(consultas.automacoes)
  const [criando, setCriando] = useState(false)
  const [busca, setBusca] = useState('')
  const termo = busca.trim().toLowerCase()
  const itens = consulta.data?.filter((a) =>
    `${a.nome} ${a.area} ${a.processo} ${TIPOS[a.tipo]}`.toLowerCase().includes(termo),
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Automações"
        actions={
          <Button onClick={() => setCriando(true)}>
            <Plus aria-hidden /> Nova automação
          </Button>
        }
      />
      <div className="max-w-sm">
        <SearchInput
          aria-label="Buscar automação"
          placeholder="Buscar por nome, tipo, área ou processo"
          value={busca}
          onChange={(evento) => setBusca(evento.target.value)}
        />
      </div>
      <Tabela
        consulta={consulta}
        itens={itens}
        colunas={COLUNAS}
        vazio={termo ? 'Nada encontrado.' : 'Nenhuma automação cadastrada.'}
      />
      {criando ? <DialogAutomacao fechar={() => setCriando(false)} /> : null}
    </div>
  )
}
