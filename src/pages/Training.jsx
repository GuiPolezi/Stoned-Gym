import { useState } from 'react'
import { useStore } from '../store'
import Planner from '../components/Planner'
import { GymStats, RunRoute, RunStats } from '../components/Stats'
import { DayActions } from '../components/DayPanel'
import { Icon, useReveal } from '../components/ui'
import { MONTHS, today } from '../lib/dates'

function MonthNav({ month, setMonth }) {
  const shift = (n) => { const d = new Date(month.y, month.m + n, 1); setMonth({ y: d.getFullYear(), m: d.getMonth() }) }
  return (
    <div className="month-nav">
      <button className="icon-btn" onClick={() => shift(-1)}><Icon name="chevL" /></button>
      <span>{MONTHS[month.m]} {month.y}</span>
      <button className="icon-btn" onClick={() => shift(1)}><Icon name="chev" /></button>
    </div>
  )
}

export function Gym() {
  const { data } = useStore()
  const t = today()
  const [month, setMonth] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const ref = useReveal([])
  return (
    <div className="page" ref={ref}>
      <header className="page-head reveal">
        <div>
          <span className="eyebrow">Musculação</span>
          <h1>Rotina de treinos</h1>
          <p className="muted">Monte blocos semanais (Força, Hipertrofia, Resistência, Regenerativo…) e escolha qual bloco vale para cada semana do mês.</p>
        </div>
      </header>
      <div className="panel reveal today-strip"><h3>Treino de hoje</h3><DayActions date={t} compact /></div>
      <Planner area="gym" />
      <section className="section reveal">
        <div className="section-head"><h2>Ganhos do mês</h2><MonthNav month={month} setMonth={setMonth} /></div>
        <GymStats data={data} y={month.y} m={month.m} />
      </section>
    </div>
  )
}

export function Run() {
  const { data } = useStore()
  const t = today()
  const [month, setMonth] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const ref = useReveal([])
  return (
    <div className="page" ref={ref}>
      <header className="page-head reveal">
        <div>
          <span className="eyebrow">Corrida</span>
          <h1>Plano de corrida</h1>
          <p className="muted">Planeje regenerativos, longões, tiros e treinos de ritmo. Cada corrida concluída avança seu percurso do mês.</p>
        </div>
        <MonthNav month={month} setMonth={setMonth} />
      </header>
      <div className="panel reveal"><RunRoute data={data} y={month.y} m={month.m} /></div>
      <div className="panel reveal today-strip"><h3>Hoje</h3><DayActions date={t} compact /></div>
      <Planner area="run" />
      <section className="section reveal">
        <div className="section-head"><h2>Ganhos do mês</h2><MonthNav month={month} setMonth={setMonth} /></div>
        <RunStats data={data} y={month.y} m={month.m} />
      </section>
    </div>
  )
}
