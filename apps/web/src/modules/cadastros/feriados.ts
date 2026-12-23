const FIXOS = [
  ['01-01', 'Confraternização Universal'],
  ['04-21', 'Tiradentes'],
  ['05-01', 'Dia do Trabalho'],
  ['09-07', 'Independência'],
  ['10-12', 'Nossa Senhora Aparecida'],
  ['11-02', 'Finados'],
  ['11-15', 'Proclamação da República'],
  ['11-20', 'Consciência Negra'],
  ['12-25', 'Natal'],
] as const

/** Domingo de Páscoa pelo algoritmo de Meeus. */
const pascoa = (ano: number) => {
  const a = ano % 19
  const b = Math.floor(ano / 100)
  const c = ano % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const total = h + l - 7 * m + 114
  return new Date(Date.UTC(ano, Math.floor(total / 31) - 1, (total % 31) + 1))
}

/** Feriados nacionais do ano. Estaduais, municipais e pontos facultativos ficam por conta de quem cadastra. */
export const feriadosNacionais = (ano: number) => {
  const sexta = pascoa(ano)
  sexta.setUTCDate(sexta.getUTCDate() - 2)
  return [
    ...FIXOS.map(([dia, descricao]) => ({ dia: `${ano}-${dia}`, descricao })),
    { dia: sexta.toISOString().slice(0, 10), descricao: 'Sexta-feira Santa' },
  ].toSorted((x, y) => x.dia.localeCompare(y.dia))
}
