const formatadores = new Map<string, Intl.DateTimeFormat>()
const formatador = (fuso: string) => {
  let f = formatadores.get(fuso)
  if (!f) {
    f = new Intl.DateTimeFormat('sv-SE', { timeZone: fuso, dateStyle: 'short', timeStyle: 'medium' })
    formatadores.set(fuso, f)
  }
  return f
}

/** Dia e hora de parede de um instante no fuso informado. */
export const paraLocal = (instante: Date, fuso: string) => {
  const [dia = '', hora = ''] = formatador(fuso).format(instante).split(' ')
  return { dia, hora }
}

/**
 * Instante de um dia e hora de parede. Hora que não existe (início do horário de verão) avança para
 * depois do salto; hora repetida usa a primeira ocorrência.
 */
export const paraInstante = (dia: string, hora: string, fuso: string) => {
  const alvo = Date.parse(`${dia}T${hora.length === 5 ? `${hora}:00` : hora}Z`)
  const deslocamento = (ms: number) => {
    const local = paraLocal(new Date(ms), fuso)
    return Date.parse(`${local.dia}T${local.hora}Z`) - ms
  }
  const antes = deslocamento(alvo - 86_400_000)
  const depois = deslocamento(alvo + 86_400_000)
  const candidatos = [alvo - Math.max(antes, depois), alvo - Math.min(antes, depois)]
  const exato = candidatos.find((ms) => ms + deslocamento(ms) === alvo)
  return new Date(exato ?? alvo - antes)
}

export const somarDias = (dia: string, dias: number) =>
  new Date(Date.parse(`${dia}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10)

/** 0 = domingo, 6 = sábado. */
export const diaDaSemana = (dia: string) => new Date(`${dia}T00:00:00Z`).getUTCDay()
