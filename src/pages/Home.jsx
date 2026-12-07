import { Suspense, lazy, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useStore } from '../store'
import Calendar from '../components/Calendar'
import { DayModal } from '../components/DayPanel'
import Today from '../components/home/Today'
import { Counter } from '../components/ui'
import { gymMonth, runMonth } from '../components/Stats'
import { DAYS, MONTHS, dow, today, weekOfMonth } from '../lib/dates'
import { blockFor, exercisesByMuscle, muscleStatus, streak } from '../lib/model'
import { MUSCLES } from '../lib/muscles'
import { hrMax, tdee, vo2Uth, vo2Cooper } from '../lib/calc'

gsap.registerPlugin(ScrollTrigger)

// Three.js + modelo anatômico só carregam quando a Home abre
const Body3D = lazy(() => import('../components/Body3D'))

/** Título de seção com o texto dentro de uma máscara (sobe de baixo ao entrar na tela). */
function Title({ as: Tag = 'h2', className = '', children }) {
  return <Tag className={'h-title ' + className}><span className="h-mask"><span className="h-rise">{children}</span></span></Tag>
}

function Kpi({ label, value, decimals = 0, suffix = '', hint, color }) {
  return (
    <div className="kpi h-anim" style={{ '--k': color }}>
      <span className="kpi-label">{label}</span>
      <b className="kpi-value"><Counter value={value} decimals={decimals} suffix={suffix} /></b>
      <span className="kpi-hint">{hint}</span>
    </div>
  )
}

const QUICK = [
  ['gym', 'Rotina de musculação', 'Editar blocos, exercícios e vídeos', 'var(--lime)'],
  ['run', 'Plano de corrida', 'Percurso do mês e estatísticas', 'var(--cyan)'],
  ['diet', 'Plano alimentar', 'Refeições, calorias e macros do dia', 'var(--amber)'],
  ['profile', 'Meu perfil', 'Medidas que deixam os cálculos mais precisos', 'var(--violet)'],
]

export default function Home({ go }) {
  const { data } = useStore()
  const t = today()
  const [day, setDay] = useState(null) // dia clicado no calendário
  const [detail, setDetail] = useState(null) // "Ver Detalhes" de hoje: 'gym' | 'run'
  const [month, setMonth] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const [hl, setHl] = useState(null) // músculo sob o ponteiro na lista → contorno no corpo
  const main = useRef(null)
  const status = useMemo(() => muscleStatus(data), [data])
  const exercises = useMemo(() => exercisesByMuscle(data, t), [data, t.getTime()]) // eslint-disable-line -- refaz na virada do dia
  const gm = useMemo(() => gymMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line
  const rm = useMemo(() => runMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line
  const p = data.profile
  const recovering = Object.entries(status).filter(([, s]) => s.level === 'recovering').sort((a, b) => b[1].amount - a[1].amount)
  const gb = blockFor(data.gym, t)
  const vo2 = vo2Uth(p) ?? vo2Cooper(p) ?? rm.best?.v
  const days = streak(data)

  // entrada das seções conforme o scroll (só a coluna da esquerda rola; o corpo fica fixo)
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
        for (const sec of gsap.utils.toArray('.h-sec')) {
          const st = { trigger: sec, start: 'top 85%', once: true }
          // só anima o que existe na seção (lista vazia gera aviso do GSAP)
          const from = (sel, vars) => {
            const els = sec.querySelectorAll(sel)
            if (els.length) gsap.from(els, { ...vars, scrollTrigger: st })
          }
          from('.h-rise', { yPercent: 110, duration: 1.1, ease: 'expo.out' })
          from('.h-sub', { opacity: 0, y: 12, duration: 0.8, ease: 'expo.out', delay: 0.15 })
          from('.h-anim', { opacity: 0, y: 28, duration: 0.9, ease: 'expo.out', stagger: 0.07, delay: 0.2 })
          from('.recov-fill', { scaleX: 0, transformOrigin: 'left center', duration: 1.2, ease: 'power3.out', stagger: 0.06, delay: 0.35 })
        }
      })
    }, main)
    return () => ctx.revert()
  }, [])

  return (
    <div className="home2">
      <div className="home2-main" ref={main}>
        <section className="h-sec h-today">
          <Title as="h1" className="xl">HOJE</Title>
          <p className="h-date h-sub">{DAYS[dow(t)]} <i /> {t.getDate()} de {MONTHS[t.getMonth()]}</p>
          <p className="h-week h-sub">
            {weekOfMonth(t)}ª Semana do Mês:
            {gb && <span className="h-pill" style={{ '--c': gb.color }}>{gb.name}</span>}
          </p>
          <Today onDetails={setDetail} />
        </section>

        <section className="h-sec">
          <Title>Estado Muscular</Title>
          <div className="h-card h-anim">
            {recovering.length ? (
              <ul className="recov2" onMouseLeave={() => setHl(null)}>
                {recovering.map(([k, s]) => (
                  <li key={k} onMouseEnter={() => setHl(k)}>
                    <span>{MUSCLES[k].label}</span>
                    <div className="recov-track"><i className="recov-fill" style={{ width: `${Math.max(6, s.amount * 100)}%` }} /></div>
                    <em>~{Math.max(1, s.left)}h</em>
                  </li>
                ))}
              </ul>
            ) : <p className="h-empty">Todos os músculos recuperados. Bora treinar! 💪</p>}
          </div>
        </section>

        <section className="h-sec">
          <Title>Estatísticas</Title>
          <div className="h-stats">
            <Kpi label="Sequência" value={days} suffix={days === 1 ? ' Dia' : ' Dias'} hint="Dias de treino sem furar o plano" color="var(--lime)" />
            <Kpi label="Treinos no mês" value={gm.count} hint={`${gm.planned} planejados`} color="var(--text)" />
            <Kpi label="Km no mês" value={rm.km} decimals={1} hint={`Meta ${rm.plannedKm.toFixed(0)} km`} color="var(--cyan)" />
            <Kpi label="Calorias no mês" value={gm.kcal + rm.kcal} suffix=" kcal" hint="Treinos + corridas (estim.)" color="var(--amber)" />
            <Kpi label="VO₂máx estimado" value={vo2} decimals={1} hint="ml/kg/min" color="var(--violet)" />
            <Kpi label="Gasto diário (GET)" value={tdee(p)} suffix=" kcal" hint={`FC máx ${hrMax(p) ?? '—'} bpm`} color="var(--text)" />
          </div>
        </section>

        <section className="h-sec">
          <Title>Calendário</Title>
          <div className="h-card h-cal h-anim">
            <Calendar data={data} onDay={setDay} month={month} onMonth={setMonth} />
          </div>
        </section>

        <section className="h-sec">
          <Title>Atalhos</Title>
          <div className="h-quick">
            {QUICK.map(([k, title, desc, c]) => (
              <button key={k} type="button" className="qcard h-anim" style={{ '--q': c }} onClick={() => go(k)}>
                <b>{title}</b><span>{desc}</span>
              </button>
            ))}
            {!p.restHR && <p className="qtip h-anim">Dica: informe sua <b>FC de repouso</b> no perfil para estimar o VO₂máx e as zonas de treino.</p>}
          </div>
        </section>
      </div>

      <aside className="home2-body" aria-label="Corpo 3D: estado muscular">
        <Suspense fallback={null}>
          <Body3D surface="float" status={status} exercises={exercises} sex={p.sex} onPlan={() => go('gym')} height="100%" highlight={hl} />
        </Suspense>
      </aside>
      <DayModal date={day} onClose={() => setDay(null)} />
      <DayModal date={detail ? t : null} only={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
