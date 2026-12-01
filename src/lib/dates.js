export const DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
export const DAYS_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

export const pad = (n) => String(n).padStart(2, '0')
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseYmd = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
/** Dia da semana com segunda = 0 … domingo = 6 */
export const dow = (d) => (d.getDay() + 6) % 7
export const addDays = (d, n) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() + n)
  return x
}
export const mondayOf = (d) => addDays(d, -dow(d))
export const weekKey = (d) => ymd(mondayOf(d))
export const sameDay = (a, b) => ymd(a) === ymd(b)
export const today = () => {
  const n = new Date()
  return new Date(n.getFullYear(), n.getMonth(), n.getDate())
}

/** Semanas (segunda→domingo) que cobrem o mês. */
export function monthWeeks(year, month) {
  const last = new Date(year, month + 1, 0)
  let start = mondayOf(new Date(year, month, 1))
  const weeks = []
  while (start <= last) {
    const w = []
    for (let i = 0; i < 7; i++) w.push(addDays(start, i))
    weeks.push(w)
    start = addDays(start, 7)
  }
  return weeks
}

export function weekOfMonth(d) {
  const weeks = monthWeeks(d.getFullYear(), d.getMonth())
  const k = weekKey(d)
  return weeks.findIndex((w) => ymd(w[0]) === k) + 1
}

export const inMonth = (dateStr, year, month) => {
  const d = parseYmd(dateStr)
  return d.getFullYear() === year && d.getMonth() === month
}

export const fmtDate = (d) => `${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()}`
