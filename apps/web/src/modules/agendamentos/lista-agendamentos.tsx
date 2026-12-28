import { RowActionsMenu } from '@repo/global'
import type { Agendamento } from '@repo/models'
import { Button, DropdownMenuItem, DropdownMenuSeparator } from '@repo/shared'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Play, Plus } from 'lucide-react'
import { useState } from 'react'
import { SeloAtivo } from '~/components/estado-execucao'
import { Excluir } from '~/components/excluir'
import { Tabela } from '~/components/tabela'
import { useAcao } from '~/hooks/use-acao'
import { api } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { dataHora, duracao } from '~/lib/formato'
import { DialogAgendamento } from './dialog-agendamento'
import { DialogExecutar, DialogProximas } from './dialogs-acao'

const regra = (a: Agendamento) => {
  if (a.tipo === 'cron') return a.cron
  if (a.tipo === 'intervalo') return `A cada ${a.intervaloMin} min`
  return a.tipo === 'unica' ? 'Uma única vez' : 'Só manual'
}

type Aberto =
  | { tipo: 'novo' }
  | { tipo: 'editar' | 'executar' | 'proximas' | 'excluir'; agendamento: Agendamento }

export const ListaAgendamentos = ({ automacaoId }: { automacaoId?: string }) => {
  const consulta = useQuery(consultas.agendamentos)
  const [aberto, setAberto] = useState<Aberto>()
  const fechar = () => setAberto(undefined)
  const alternar = useAcao((a: Agendamento) => api.put(`agendamentos/${a.id}/ativo`, { ativo: !a.ativo }), {
    recursos: ['agendamentos', 'automacoes', 'execucoes', 'painel'],
  })
  const itens = consulta.data?.filter((a) => !automacaoId || a.automacaoId === automacaoId)

  return (
    <div className="flex flex-col gap-4">
      <Button className="self-end" onClick={() => setAberto({ tipo: 'novo' })}>
        <Plus aria-hidden /> Novo agendamento
      </Button>
      <Tabela
        consulta={consulta}
        itens={itens}
        vazio="Nenhum agendamento. Crie um, mesmo que só manual, para poder executar."
        colunas={[
          {
            titulo: 'Agendamento',
            celula: (a) => (
              <>
                <span className="font-semibold">{a.nome}</span>
                {automacaoId ? null : (
                  <Link
                    to="/automacoes/$id"
                    params={{ id: a.automacaoId }}
                    className="block text-muted-foreground hover:underline"
                  >
                    {a.automacao}
                  </Link>
                )}
              </>
            ),
          },
          { titulo: 'Quando', celula: (a) => regra(a) },
          { titulo: 'Próxima', celula: (a) => dataHora(a.proximaEm, a.fuso) },
          { titulo: 'Pool', celula: (a) => a.pool },
          {
            titulo: 'Tempo médio',
            celula: ({ metricas: m }) => (
              <span title={`Mediana: ${duracao(m.medianaS)}`}>
                {duracao(m.mediaS)}
                <span className="block text-xs text-muted-foreground">
                  {m.concluidas} ok, {m.falhas} com falha
                </span>
              </span>
            ),
          },
          { titulo: 'Poupado', celula: (a) => duracao(a.metricas.economiaS) },
          {
            titulo: 'Estado',
            celula: (a) => <SeloAtivo ativo={a.ativo} inativo="Pausado" />,
          },
          {
            titulo: 'Ações',
            className: 'text-right',
            celula: (a) => (
              <div className="flex justify-end">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Executar ${a.nome} agora`}
                  onClick={() => setAberto({ tipo: 'executar', agendamento: a })}
                >
                  <Play aria-hidden />
                </Button>
                <RowActionsMenu label={`Ações de ${a.nome}`}>
                  {a.tipo === 'manual' ? null : (
                    <DropdownMenuItem onClick={() => setAberto({ tipo: 'proximas', agendamento: a })}>
                      Próximas e pular
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={() => setAberto({ tipo: 'editar', agendamento: a })}>
                    Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => alternar.mutate(a)}>
                    {a.ativo ? 'Pausar' : 'Retomar'}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setAberto({ tipo: 'excluir', agendamento: a })}>
                    Excluir
                  </DropdownMenuItem>
                </RowActionsMenu>
              </div>
            ),
          },
        ]}
      />
      {aberto?.tipo === 'novo' ? <DialogAgendamento automacaoId={automacaoId} fechar={fechar} /> : null}
      {aberto?.tipo === 'editar' ? <DialogAgendamento editando={aberto.agendamento} fechar={fechar} /> : null}
      {aberto?.tipo === 'executar' ? (
        <DialogExecutar agendamento={aberto.agendamento} fechar={fechar} />
      ) : null}
      {aberto?.tipo === 'proximas' ? (
        <DialogProximas agendamento={aberto.agendamento} fechar={fechar} />
      ) : null}
      {aberto?.tipo === 'excluir' ? (
        <Excluir
          recurso="agendamentos"
          item={aberto.agendamento}
          descricao="Ele deixa de rodar. As execuções já feitas continuam no histórico."
          fechar={fechar}
        />
      ) : null}
    </div>
  )
}
