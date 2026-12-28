import type { TipoAgendamento } from '@repo/models'
import { Cron } from 'croner'
import { diaDaSemana, paraInstante, paraLocal, somarDias } from './tempo'

export interface Regra {
  tipo: TipoAgendamento
  cron: string
  intervaloMin: number
  fuso: string
  ancora: Date
}

const MIN_POR_DIA = 1440

/** Próxima ocorrência depois do instante informado, sem olhar feriados. */
export const proximaOcorrencia = (regra: Regra, depoisDe: Date): Date | null => {
  if (regra.tipo === 'manual') return null
  if (regra.tipo === 'unica') return regra.ancora > depoisDe ? regra.ancora : null
  if (regra.tipo === 'cron') return new Cron(regra.cron, { timezone: regra.fuso }).nextRun(depoisDe)
  if (regra.ancora > depoisDe) return regra.ancora
  // Intervalos em dias mantêm a hora local quando o relógio muda; os menores contam tempo decorrido
  if (regra.intervaloMin % MIN_POR_DIA === 0) {
    const passo = regra.intervaloMin / MIN_POR_DIA
    const inicio = paraLocal(regra.ancora, regra.fuso)
    const decorridos = Math.floor((depoisDe.getTime() - regra.ancora.getTime()) / 86_400_000)
    let n = Math.max(0, Math.floor(decorridos / passo) - 1)
    for (;;) {
      const em = paraInstante(somarDias(inicio.dia, n * passo), inicio.hora, regra.fuso)
      if (em > depoisDe) return em
      n += 1
    }
  }
  const passoMs = regra.intervaloMin * 60_000
  const passos = Math.floor((depoisDe.getTime() - regra.ancora.getTime()) / passoMs) + 1
  return new Date(regra.ancora.getTime() + passos * passoMs)
}

export const cronValido = (cron: string, fuso: string) => {
  try {
    return new Cron(cron, { timezone: fuso }).nextRun() !== null
  } catch {
    return false
  }
}

export interface Bloqueios {
  calendario: { bloqueiaFimDeSemana: boolean; dias: Array<{ dia: string; descricao: string }> } | null
  acao: 'pular' | 'adiar'
  pularVespera: boolean
  /** Dias pulados à mão neste agendamento: dia e motivo. */
  pulados: ReadonlyMap<string, string>
}

const naoUtil = (dia: string, calendario: Bloqueios['calendario']) => {
  if (!calendario) return null
  const feriado = calendario.dias.find((d) => d.dia === dia)
  if (feriado) return `Dia não útil${feriado.descricao ? `: ${feriado.descricao}` : ''}`
  if (calendario.bloqueiaFimDeSemana && [0, 6].includes(diaDaSemana(dia))) return 'Fim de semana'
  return null
}

const motivoBloqueio = (dia: string, b: Bloqueios) => {
  if (b.pulados.has(dia)) return `Pulada manualmente${b.pulados.get(dia) ? `: ${b.pulados.get(dia)}` : ''}`
  const hoje = naoUtil(dia, b.calendario)
  if (hoje) return hoje
  const amanha = b.pularVespera ? naoUtil(somarDias(dia, 1), b.calendario) : null
  return amanha ? `Véspera de dia não útil (${amanha})` : null
}

export type Avaliacao =
  | { situacao: 'executa' }
  | { situacao: 'pulada'; motivo: string }
  | { situacao: 'adiada'; motivo: string; para: Date }

/** Decide se a ocorrência roda, é pulada ou vai para o próximo dia útil, na mesma hora local. */
export const avaliarDia = (em: Date, fuso: string, b: Bloqueios): Avaliacao => {
  const { dia, hora } = paraLocal(em, fuso)
  const motivo = motivoBloqueio(dia, b)
  if (!motivo) return { situacao: 'executa' }
  // Pular à mão é uma escolha explícita: não adia
  if (b.acao === 'pular' || b.pulados.has(dia)) return { situacao: 'pulada', motivo }
  for (let n = 1; n <= 60; n += 1) {
    const candidato = somarDias(dia, n)
    if (!motivoBloqueio(candidato, b))
      return { situacao: 'adiada', motivo, para: paraInstante(candidato, hora, fuso) }
  }
  return { situacao: 'pulada', motivo: `${motivo}; sem dia útil nos próximos 60 dias` }
}

const DIAS_A_FRENTE = 7
const MINIMO_REGISTRADAS = 3
const MAXIMO_REGISTRADAS = 200
const MAXIMO_AVALIADAS = 2000

export interface Projecao {
  previstoPara: Date
  /** Horário original, quando foi adiada. */
  adiadaDe: Date | null
}

/**
 * Execuções que devem aparecer com antecedência na tela, para poderem ser puladas uma a uma.
 * São as dos próximos 7 dias, com pelo menos 3 (agenda mensal) e no máximo 200 (agenda por minuto).
 */
export const projetar = (regra: Regra, primeira: Date | null, b: Bloqueios, agora: Date): Projecao[] => {
  const limite = agora.getTime() + DIAS_A_FRENTE * 86_400_000
  const projetadas: Projecao[] = []
  let em = primeira
  for (let n = 0; em && n < MAXIMO_AVALIADAS && projetadas.length < MAXIMO_REGISTRADAS; n += 1) {
    if (em.getTime() > limite && projetadas.length >= MINIMO_REGISTRADAS) break
    const avaliacao = avaliarDia(em, regra.fuso, b)
    if (avaliacao.situacao === 'executa') projetadas.push({ previstoPara: em, adiadaDe: null })
    if (avaliacao.situacao === 'adiada') projetadas.push({ previstoPara: avaliacao.para, adiadaDe: em })
    em = proximaOcorrencia(regra, em)
  }
  return projetadas
}

const PONTUAL_MS = 60_000

/** Separa as ocorrências vencidas entre as que rodam e as que se perderam (servidor fora do ar). */
export const separarPerdidas = (
  vencidas: Date[],
  agora: Date,
  politica: 'so_ultima' | 'executar_todas' | 'ignorar',
  toleranciaMin: number,
) => {
  const pontuais = vencidas.filter((em) => agora.getTime() - em.getTime() <= PONTUAL_MS)
  const perdidas = vencidas.slice(0, vencidas.length - pontuais.length)
  let recuperadas: Date[] = []
  if (politica === 'executar_todas') recuperadas = perdidas.slice(-100)
  if (politica === 'so_ultima' && pontuais.length === 0)
    recuperadas = perdidas.slice(-1).filter((em) => agora.getTime() - em.getTime() <= toleranciaMin * 60_000)
  return {
    rodar: [...recuperadas, ...pontuais],
    descartadas: perdidas.slice(0, perdidas.length - recuperadas.length),
  }
}
