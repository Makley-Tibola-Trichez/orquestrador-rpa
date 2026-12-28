import type {
  Agendamento,
  Alerta,
  Area,
  AutomacaoResumo,
  Calendario,
  Evento,
  Execucao,
  ExecucaoDetalhe,
  Fila,
  Integracao,
  ItemDetalhe,
  ItemFila,
  LinhaLog,
  Pagina,
  Painel,
  Pool,
  PreviaExecucao,
  Processo,
  Segredo,
  Sessao,
  Usuario,
  VariaveisDaVm,
  Variavel,
  WorkerResumo,
} from '@repo/models'
import { ehFinal } from '@repo/models'
import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { api } from './api'

// Os avisos do servidor atualizam as telas na hora; o intervalo cobre avisos perdidos
const AO_VIVO = { refetchInterval: 15_000 }
const LOTE_LOGS = 5000
const lista = <T>(recurso: string) =>
  queryOptions({ queryKey: [recurso], queryFn: () => api.get<T[]>(recurso) })

const montarBusca = (filtro: Record<string, string | number | undefined>) => {
  const usados = Object.entries(filtro).filter(([, valor]) => valor !== undefined)
  return new URLSearchParams(usados.map(([nome, valor]) => [nome, String(valor)])).toString()
}

export const consultas = {
  sessao: queryOptions({ queryKey: ['sessao'], queryFn: () => api.get<Sessao>('sessao'), staleTime: 60_000 }),
  painel: queryOptions({ queryKey: ['painel'], queryFn: () => api.get<Painel>('painel'), ...AO_VIVO }),
  areas: lista<Area>('areas'),
  processos: lista<Processo>('processos'),
  calendarios: lista<Calendario>('calendarios'),
  variaveis: lista<Variavel>('variaveis'),
  segredos: lista<Segredo>('segredos'),
  usuarios: lista<Usuario>('usuarios'),
  alertas: lista<Alerta>('alertas'),
  integracoes: lista<Integracao>('integracoes'),
  filas: { ...lista<Fila>('filas'), ...AO_VIVO },
  pools: { ...lista<Pool>('pools'), ...AO_VIVO },
  workers: { ...lista<WorkerResumo>('workers'), ...AO_VIVO },
  automacoes: { ...lista<AutomacaoResumo>('automacoes'), ...AO_VIVO },
  agendamentos: { ...lista<Agendamento>('agendamentos'), ...AO_VIVO },
  fila: (id: string) =>
    queryOptions({ queryKey: ['filas', id], queryFn: () => api.get<Fila>(`filas/${id}`), ...AO_VIVO }),
  itens: (filaId: string, filtro: Record<string, string | number | undefined>) =>
    queryOptions({
      queryKey: ['filas', filaId, 'itens', filtro],
      queryFn: () => api.get<Pagina<ItemFila>>(`filas/${filaId}/itens?${montarBusca(filtro)}`),
      placeholderData: keepPreviousData,
      ...AO_VIVO,
    }),
  item: (filaId: string, id: string) =>
    queryOptions({
      queryKey: ['filas', filaId, 'itens', id],
      queryFn: () => api.get<ItemDetalhe>(`filas/${filaId}/itens/${id}`),
      ...AO_VIVO,
    }),
  variaveisDaVm: (id: string) =>
    queryOptions({
      queryKey: ['workers', id, 'variaveis'],
      queryFn: () => api.get<VariaveisDaVm>(`workers/${id}/variaveis`),
      // O formulário parte destes valores: precisam ser os de agora
      gcTime: 0,
    }),
  automacao: (id: string) =>
    queryOptions({
      queryKey: ['automacoes', id],
      queryFn: () => api.get<AutomacaoResumo>(`automacoes/${id}`),
      ...AO_VIVO,
    }),
  segredosDaAutomacao: (id: string) =>
    queryOptions({
      queryKey: ['automacoes', id, 'segredos'],
      queryFn: () => api.get<string[]>(`automacoes/${id}/segredos`),
    }),
  previa: (id: string) =>
    queryOptions({
      queryKey: ['agendamentos', id, 'previa'],
      queryFn: () => api.get<PreviaExecucao[]>(`agendamentos/${id}/previa`),
    }),
  eventos: (pagina: number) =>
    queryOptions({
      queryKey: ['eventos', pagina],
      queryFn: () => api.get<Pagina<Evento>>(`eventos?pagina=${pagina}`),
      placeholderData: keepPreviousData,
    }),
  execucoes: (filtro: Record<string, string | number | undefined>) =>
    queryOptions({
      queryKey: ['execucoes', filtro],
      queryFn: () => api.get<Pagina<Execucao>>(`execucoes?${montarBusca(filtro)}`),
      placeholderData: keepPreviousData,
      ...AO_VIVO,
    }),
  execucao: (id: string) =>
    queryOptions({
      queryKey: ['execucoes', id],
      queryFn: () => api.get<ExecucaoDetalhe>(`execucoes/${id}`),
      refetchInterval: ({ state }) => (state.data && ehFinal(state.data.estado) ? false : 5000),
    }),
  /** Busca só o que falta depois da última linha já carregada e guarda as mais recentes. */
  logs: (execucaoId: string, tentativaId: string, aoVivo: boolean) =>
    queryOptions({
      queryKey: ['logs', tentativaId],
      queryFn: async ({ client }) => {
        let linhas = client.getQueryData<LinhaLog[]>(['logs', tentativaId]) ?? []
        for (;;) {
          const depoisDe = linhas.at(-1)?.sequencia ?? -1
          const busca = `tentativaId=${tentativaId}&depoisDe=${depoisDe}&limite=${LOTE_LOGS}`
          const novas = await api.get<LinhaLog[]>(`execucoes/${execucaoId}/logs?${busca}`)
          linhas = [...linhas, ...novas].slice(-LOTE_LOGS)
          if (novas.length < LOTE_LOGS) return linhas
        }
      },
      refetchInterval: aoVivo ? 5000 : false,
    }),
}
