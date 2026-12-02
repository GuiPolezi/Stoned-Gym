import { Suspense, lazy, useMemo, useRef, useState } from 'react'
import { useStore } from '../../store'
import Calendar from '../../components/Calendar'
import { DayActions, DayModal } from '../../components/DayPanel'
import { Counter } from '../../components/ui'
import { gymMonth, runMonth } from '../../components/Stats'
import { DAYS, MONTHS, dow, today, weekOfMonth } from '../../lib/dates'
import { blockFor, exercisesByMuscle, muscleStatus, streak } from '../../lib/model'
import { MUSCLES, MUSCLE_KEYS } from '../../lib/muscles'
import { fmt, hrMax, tdee, vo2Uth, vo2Cooper } from '../../lib/calc'
import { MODEL_URL } from '../shared/routes'
import { firstVisit, gsap, useMotion } from '../shared/motion'

const Body3D = lazy(() => import('../../components/Body3D'))

/** Linhas do estado muscular: recuperando primeiro, depois o que foi treinado na semana. */
function muscleRows(status) {
  const rows = Object.entries(status).filter(([, s]) => s.level !== 'fresh')
  return rows.sort((a, b) => (a[1].level === b[1].level ? b[1].amount - a[1].amount : a[1].level === 'recovering' ? -1 : 1))
}

export default function Home05({ go, reduce }) {
  const { data } = useStore()
  const t = today()
  const [day, setDay] = useState(null)
  const [month, setMonth] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const [lit, setLit] = useState(null) // grupo aceso pela lista (destaca no corpo)
  const [bodyHover, setBodyHover] = useState(null) // grupo sob o ponteiro no corpo (destaca na lista)
  const status = useMemo(() => muscleStatus(data), [data])
  const exercises = useMemo(() => exercisesByMuscle(data, t), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const gm = useMemo(() => gymMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const rm = useMemo(() => runMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const p = data.profile
  const rows = muscleRows(status)
  const fresh = MUSCLE_KEYS.length - rows.length // muscleStatus só traz músculos com registro
  const gb = blockFor(data.gym, t)
  const [hour] = useState(() => new Date().getHours()) // saudação fixa durante a visita
  const hello = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'
  const vo2 = vo2Uth(p) ?? vo2Cooper(p) ?? rm.best?.v
  const seq = streak(data)
  const ref = useRef(null)

  // entrada só na primeira visita da aba: título por linha, o resto sobe 12 px (valores da taste-skill)
  useMotion(ref, ({ q, reduce: r }) => {
    if (r || !firstVisit('t05-home')) return
    gsap.from(q('.t5-h1'), { opacity: 0, y: 18, duration: 0.7, ease: 't5-enter', clearProps: 'opacity,transform' })
    gsap.from(q('[data-enter]'), { opacity: 0, y: 12, duration: 0.52, ease: 't5-enter', stagger: 0.06, delay: 0.12, clearProps: 'opacity,transform' })
  }, [])

  return (
    <div className="t5-page" ref={ref}>
      <header className="t5-head">
        <div>
          <p className="t5-date" data-enter>{DAYS[dow(t)]}, {t.getDate()} de {MONTHS[t.getMonth()].toLowerCase()}</p>
          <h1 className="t5-h1">{hello}{p.name ? `, ${p.name.split(' ')[0]}` : ''}.</h1>
        </div>
        <p className="t5-week" data-enter style={{ '--c': gb?.color }}>
          <span className="t5-week-n">S{weekOfMonth(t)}</span>
          <span>Semana {weekOfMonth(t)} de {MONTHS[t.getMonth()].toLowerCase()}<br /><b>Bloco {gb?.name}</b></span>
        </p>
      </header>

      <div className="t5-hero">
        <section className="t5-body" data-section="body" tabIndex={-1} aria-label="Corpo 3D" data-enter>
          <Suspense fallback={<div className="body3d t5-body3d" style={{ height: 'var(--t5-body-h)' }} />}>
            <Body3D persistMode={false}
              className="t5-body3d" height="var(--t5-body-h)" clearColor="#07090d" modelUrl={MODEL_URL}
              status={status} exercises={exercises} sex={p.sex} onPlan={() => go('gym', 'days')}
              still={reduce} highlight={lit} onHoverGroup={setBodyHover}
            />
          </Suspense>
        </section>

        <div className="t5-side">
          <section className="t5-block" data-section="today" tabIndex={-1} aria-labelledby="t5-today-h" data-enter>
            <div className="t5-block-head">
              <h2 id="t5-today-h">Hoje</h2>
              <button type="button" className="t5-link" onClick={() => setDay(t)}>Detalhes do dia</button>
            </div>
            <DayActions date={t} compact />
          </section>

          <section className="t5-block" aria-labelledby="t5-mus-h" data-enter>
            <div className="t5-block-head">
              <h2 id="t5-mus-h">Estado muscular</h2>
              <span className="t5-muted">{fresh} {fresh === 1 ? 'grupo pronto' : 'grupos prontos'}</span>
            </div>
            {rows.length ? (
              <ul className="t5-mus" onPointerLeave={() => setLit(null)}>
                {rows.map(([k, s]) => (
                  <li key={k}>
                    <button
                      type="button"
                      className={'t5-mus-row is-' + s.level + (bodyHover === k || lit === k ? ' is-lit' : '')}
                      onPointerEnter={() => setLit(k)} onFocus={() => setLit(k)} onBlur={() => setLit(null)}
                      onClick={() => go('gym', 'days')}
                      aria-label={`${MUSCLES[k].label}: ${s.level === 'recovering' ? `recuperando, cerca de ${Math.max(1, s.left)} horas` : `treinado nesta semana, ${s.weekSets} séries`}`}
                    >
                      <span className="t5-mus-name">{MUSCLES[k].label}</span>
                      <span className="t5-mus-bar"><i style={{ transform: `scaleX(${s.level === 'recovering' ? Math.max(0.04, s.amount) : Math.min(1, s.weekSets / 20)})` }} /></span>
                      <span className="t5-mus-val">{s.level === 'recovering' ? `~${Math.max(1, s.left)} h` : `${s.weekSets} sér.`}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="t5-muted">Todos os grupos estão recuperados.</p>}
            <p className="t5-hint">Passe o mouse num grupo para ver onde ele fica no corpo.</p>
          </section>
        </div>
      </div>

      <section className="t5-month" data-section="month" tabIndex={-1} aria-labelledby="t5-month-h" data-enter>
        <h2 id="t5-month-h">O mês até agora</h2>
        <div className="t5-month-grid">
          <div className="t5-big">
            <span>Sequência</span>
            <b className="t5-num t5-lime">{reduce ? seq : <Counter value={seq} />}</b>
            <em>{seq === 1 ? 'dia' : 'dias'} sem furar o plano</em>
          </div>
          <div className="t5-big">
            <span>Treinos feitos</span>
            <b className="t5-num">{gm.count}<small>/{gm.planned}</small></b>
            <em>planejados no mês</em>
          </div>
          <dl className="t5-facts">
            <div><dt>Corrida</dt><dd><b className="t5-cyan">{fmt(rm.km, 1)} km</b> de {fmt(rm.plannedKm, 0)} km</dd></div>
            <div><dt>Calorias (estim.)</dt><dd><b>{fmt(gm.kcal + rm.kcal)} kcal</b> em treinos e corridas</dd></div>
            <div><dt>VO₂máx estimado</dt><dd><b>{vo2 ? fmt(vo2, 1) : '—'}</b> ml/kg/min</dd></div>
            <div><dt>Gasto diário (GET)</dt><dd><b>{fmt(tdee(p))} kcal</b> · FC máx {hrMax(p) ?? '—'} bpm</dd></div>
          </dl>
        </div>
      </section>

      <section className="t5-cal" data-section="calendar" tabIndex={-1} aria-label="Calendário" data-enter>
        <Calendar data={data} onDay={setDay} month={month} onMonth={setMonth} />
      </section>
      <DayModal date={day} onClose={() => setDay(null)} />
    </div>
  )
}
