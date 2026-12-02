import { Suspense, lazy, useMemo, useState } from 'react'
import { useStore } from '../store'
import Calendar from '../components/Calendar'
import { DayActions, DayModal } from '../components/DayPanel'
import { Stat, useReveal } from '../components/ui'
import { gymMonth, runMonth } from '../components/Stats'
import { DAYS, MONTHS, dow, today, weekOfMonth } from '../lib/dates'
import { blockFor, exercisesByMuscle, muscleStatus, streak } from '../lib/model'
import { MUSCLES } from '../lib/muscles'
import { hrMax, tdee, vo2Uth, vo2Cooper } from '../lib/calc'

// Three.js + modelo anatômico só carregam quando a Home abre
const Body3D = lazy(() => import('../components/Body3D'))

export default function Home({ go }) {
  const { data } = useStore()
  const t = today()
  const [day, setDay] = useState(null)
  const [month, setMonth] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const status = useMemo(() => muscleStatus(data), [data])
  const exercises = useMemo(() => exercisesByMuscle(data, t), [data, t.getTime()]) // eslint-disable-line -- refaz na virada do dia
  const gm = useMemo(() => gymMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line
  const rm = useMemo(() => runMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line
  const ref = useReveal([])
  const p = data.profile
  const recovering = Object.entries(status).filter(([, s]) => s.level === 'recovering').sort((a, b) => b[1].amount - a[1].amount)
  const wom = weekOfMonth(t)
  const gb = blockFor(data.gym, t)
  const hour = new Date().getHours()
  const hello = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'
  const vo2 = vo2Uth(p) ?? vo2Cooper(p) ?? rm.best?.v

  return (
    <div className="page home" ref={ref}>
      <header className="page-head reveal">
        <div>
          <span className="eyebrow">{DAYS[dow(t)]} · {t.getDate()} de {MONTHS[t.getMonth()].toLowerCase()}</span>
          <h1>{hello}{p.name ? `, ${p.name.split(' ')[0]}` : ''}.</h1>
        </div>
        <div className="week-badge" style={{ '--c': gb?.color }}>
          <span>Semana</span>
          <b>{wom}</b>
          <em>de {MONTHS[t.getMonth()].toLowerCase()} · {gb?.name}</em>
        </div>
      </header>

      <section className="home-hero">
        <div className="hero-body reveal">
          <Suspense fallback={<div className="body3d" style={{ height: 560 }} />}>
            <Body3D status={status} exercises={exercises} sex={data.profile.sex} onPlan={() => go('gym')} height={560} />
          </Suspense>
        </div>
        <div className="hero-side">
          <div className="panel reveal">
            <div className="panel-head"><h3>Hoje</h3><button className="linkish" onClick={() => setDay(t)}>detalhes →</button></div>
            <DayActions date={t} compact />
          </div>
          <div className="panel reveal">
            <div className="panel-head"><h3>Estado muscular</h3></div>
            {recovering.length ? (
              <ul className="recov-list">
                {recovering.map(([k, s]) => (
                  <li key={k}>
                    <span>{MUSCLES[k].label}</span>
                    <div className="recov-bar"><i style={{ width: `${s.amount * 100}%` }} /></div>
                    <em>~{Math.max(1, s.left)}h</em>
                  </li>
                ))}
              </ul>
            ) : <p className="muted">Todos os músculos recuperados. Bora treinar! 💪</p>}
          </div>
        </div>
      </section>

      <section className="stats-grid reveal" style={{ marginTop: 20 }}>
        <Stat label="Sequência" value={streak(data)} suffix={streak(data) === 1 ? ' dia' : ' dias'} hint="dias de treino sem furar o plano" accent="var(--lime)" />
        <Stat label="Treinos no mês" value={gm.count} hint={`${gm.planned} planejados`} />
        <Stat label="Km no mês" value={rm.km} decimals={1} hint={`meta ${rm.plannedKm.toFixed(0)} km`} accent="var(--cyan)" />
        <Stat label="Calorias no mês" value={gm.kcal + rm.kcal} suffix=" kcal" hint="treinos + corridas (estim.)" accent="var(--amber)" />
        <Stat label="VO₂máx estimado" value={vo2} decimals={1} hint="ml/kg/min" accent="var(--violet)" />
        <Stat label="Gasto diário (GET)" value={tdee(p)} suffix=" kcal" hint={`FC máx ${hrMax(p) ?? '—'} bpm`} />
      </section>

      <section className="home-cal reveal">
        <div className="panel">
          <Calendar data={data} onDay={setDay} month={month} onMonth={setMonth} />
        </div>
        <div className="panel quick">
          <h3>Atalhos</h3>
          <button className="quick-btn" onClick={() => go('gym')}><b>Rotina de musculação</b><span>Editar blocos, exercícios e vídeos</span></button>
          <button className="quick-btn cyan" onClick={() => go('run')}><b>Plano de corrida</b><span>Percurso do mês e estatísticas</span></button>
          <button className="quick-btn amber" onClick={() => go('diet')}><b>Plano alimentar</b><span>Refeições, calorias e macros do dia</span></button>
          <button className="quick-btn violet" onClick={() => go('profile')}><b>Meu perfil</b><span>Medidas que deixam os cálculos mais precisos</span></button>
          {!p.restHR && <p className="hint-box">Dica: informe sua <b>FC de repouso</b> no perfil para estimar o VO₂máx e as zonas de treino.</p>}
        </div>
      </section>
      <DayModal date={day} onClose={() => setDay(null)} />
    </div>
  )
}
