import type { EstadoExecucao, EstadoItem, Execucao, TipoAutomacao, TipoEvento } from '@repo/models'

const formatador = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const formatadorHora = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'medium' })

/** Data e hora no fuso de quem está vendo ou, se informado, no fuso do agendamento. */
export const dataHora = (iso: string | null | undefined, fuso?: string) => {
  if (!iso) return '-'
  if (!fuso) return formatador.format(new Date(iso))
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: fuso }).format(
    new Date(iso),
  )
}
export const hora = (iso: string) => formatadorHora.format(new Date(iso))
export const diaCurto = (dia: string) => dia.split('-').toReversed().slice(0, 2).join('/')
export const diaCompleto = (dia: string) => dia.split('-').toReversed().join('/')

/** Dia de hoje (AAAA-MM-DD) no fuso informado ou no do navegador. */
export const hoje = (fuso?: string) => new Intl.DateTimeFormat('en-CA', { timeZone: fuso }).format(new Date())

export const duracao = (segundos: number | null | undefined) => {
  if (segundos === null || segundos === undefined) return '-'
  const total = Math.max(0, Math.round(segundos))
  if (total < 60) return `${total} s`
  if (total < 3600) return `${Math.floor(total / 60)} min ${total % 60} s`
  return `${Math.floor(total / 3600).toLocaleString('pt-BR')} h ${Math.floor((total % 3600) / 60)} min`
}

export const entre = (inicio: string | null, fim: string | null) =>
  inicio ? duracao(((fim ? Date.parse(fim) : Date.now()) - Date.parse(inicio)) / 1000) : '-'

/** Quem ou o que criou a execução. */
export const origemDaExecucao = (e: Execucao) => {
  if (e.origem === 'fila') return 'Item de fila'
  if (e.origem === 'manual') return `Manual: ${e.criadaPor}`
  return e.adiadaDe ? `Adiada de ${dataHora(e.adiadaDe)}` : 'Agendada'
}

type Variante = 'tag' | 'tagMuted' | 'tagSuccess' | 'tagWarning' | 'tagDestructive'
export const ESTADOS: Record<EstadoExecucao, { rotulo: string; variante: Variante }> = {
  agendada: { rotulo: 'Agendada', variante: 'tagMuted' },
  na_fila: { rotulo: 'Na fila', variante: 'tag' },
  atrasada: { rotulo: 'Em atraso', variante: 'tagWarning' },
  aguardando_retentativa: { rotulo: 'Vai repetir', variante: 'tagWarning' },
  pendente: { rotulo: 'Iniciando', variante: 'tag' },
  em_execucao: { rotulo: 'Rodando', variante: 'tag' },
  cancelando: { rotulo: 'Cancelando', variante: 'tagWarning' },
  concluida: { rotulo: 'Concluída', variante: 'tagSuccess' },
  falhou: { rotulo: 'Falhou', variante: 'tagDestructive' },
  tempo_esgotado: { rotulo: 'Tempo esgotado', variante: 'tagDestructive' },
  cancelada: { rotulo: 'Cancelada', variante: 'tagMuted' },
  interrompida: { rotulo: 'Interrompida', variante: 'tagDestructive' },
  ignorada: { rotulo: 'Não rodou', variante: 'tagMuted' },
}

export const ESTADOS_DO_ITEM: Record<EstadoItem, { rotulo: string; variante: Variante }> = {
  recebido: { rotulo: 'Recebido', variante: 'tagMuted' },
  disponivel: { rotulo: 'Esperando vaga', variante: 'tag' },
  em_andamento: { rotulo: 'Em andamento', variante: 'tag' },
  em_revisao: { rotulo: 'Em revisão', variante: 'tagWarning' },
  falhou: { rotulo: 'Falhou', variante: 'tagDestructive' },
  concluido: { rotulo: 'Concluído', variante: 'tagSuccess' },
  cancelado: { rotulo: 'Cancelado', variante: 'tagMuted' },
}

export const TIPOS: Record<TipoAutomacao, string> = {
  execucao: 'Execução',
  agendada: 'Agendada',
  fila: 'Fila',
}

export const EVENTOS: Record<TipoEvento, string> = {
  execucao_falhou: 'Execução falhou',
  execucao_interrompida: 'Execução interrompida',
  execucao_ignorada: 'Execução não rodou',
  execucao_demorando: 'Execução demorando',
  vm_offline: 'VM offline',
  vm_online: 'VM voltou',
  fila_pausada: 'Fila pausada',
  fila_com_erros: 'Fila com erros',
}
