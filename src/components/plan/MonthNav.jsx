import { MONTHS, today } from '../../lib/dates'
import { Icon } from '../ui'

/** Seletor ‹ Mês › (um estado só por página; "Hoje" volta ao mês atual). `month` = { y, m }. */
export default function MonthNav({ month, setMonth }) {
  const shift = (n) => { const d = new Date(month.y, month.m + n, 1); setMonth({ y: d.getFullYear(), m: d.getMonth() }) }
  const t = today()
  const isNow = month.y === t.getFullYear() && month.m === t.getMonth()
  return (
    <div className="tr-monthnav h-anim">
      <button type="button" onClick={() => shift(-1)} aria-label="Mês anterior"><Icon name="chevL" size={18} /></button>
      <span aria-live="polite"><b>{MONTHS[month.m]}</b> {month.y}</span>
      <button type="button" onClick={() => shift(1)} aria-label="Próximo mês"><Icon name="chev" size={18} /></button>
      {!isNow && <button type="button" className="tr-mn-today" onClick={() => setMonth({ y: t.getFullYear(), m: t.getMonth() })}>Hoje</button>}
    </div>
  )
}
