import { useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useStore } from '../store'
import Planner from '../components/Planner'
import { RunRoute, RunStats } from '../components/Stats'
import { DayActions } from '../components/DayPanel'
import { Icon, Title, useReveal } from '../components/ui'
import GymToday from '../components/gym/GymToday'
import GymRoutine from '../components/gym/GymRoutine'
import GymMonth from '../components/gym/GymMonth'
import { blockSummary } from '../components/gym/shared'
import { blockFor } from '../lib/model'
import { MONTHS, today, weekOfMonth } from '../lib/dates'

gsap.registerPlugin(ScrollTrigger)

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

/** Treinos (musculação): Hoje → Rotina (abas + bloco + semana) → Semanas do mês → Ganhos do mês. Roteiro: docs/roteiro-treinos.md. */
export function Gym() {
  const { data } = useStore()
  const t = today()
  const [month, setMonth] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const root = useRef(null)
  const cur = blockFor(data.gym, t)
  const perWeek = blockSummary(cur).days

  // entrada: título, subtítulo e cada seção conforme o scroll (receita da Início/Perfil/Dieta)
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
        tl.from('.tr-head .h-rise', { yPercent: 110, duration: 1.1 })
          .from('.tr-head .h-sub', { opacity: 0, y: 12, duration: 0.8 }, 0.15)
        for (const s of gsap.utils.toArray('.tr .h-sec')) {
          const st = { trigger: s, start: 'top 85%', once: true }
          const from = (sel, vars) => { const els = s.querySelectorAll(sel); if (els.length) gsap.from(els, { ...vars, scrollTrigger: st }) }
          from('.h-rise', { yPercent: 110, duration: 1.1, ease: 'expo.out' })
          from('.h-sub', { opacity: 0, y: 12, duration: 0.8, ease: 'expo.out', delay: 0.15 })
          from('.h-anim', { opacity: 0, y: 28, duration: 0.9, ease: 'expo.out', stagger: 0.05, delay: 0.2, clearProps: 'opacity,transform' })
          from('.tr-bar-fill', { scaleX: 0, transformOrigin: 'left center', duration: 1, ease: 'power3.out', stagger: 0.04, delay: 0.35 })
          from('.tr-wbar-fill', { scaleY: 0, transformOrigin: 'bottom center', duration: 1, ease: 'power3.out', stagger: 0.06, delay: 0.35 })
        }
      })
    }, root)
    return () => ctx.revert()
  }, [])

  return (
    <div className="page tr" ref={root}>
      <header className="tr-head">
        <Title as="h1" className="xl tr-title">Treinos</Title>
        <p className="tr-sub h-sub">
          <span>{weekOfMonth(t)}ª semana de {MONTHS[t.getMonth()].toLowerCase()}</span>
          {cur && <span className="dot">bloco <b className="tr-pill tr-c" style={{ '--c': cur.color }}>{cur.name}</b></span>}
          <span className="dot">{perWeek} {perWeek === 1 ? 'treino' : 'treinos'} por semana</span>
        </p>
      </header>
      <GymToday />
      <GymRoutine />
      <GymMonth month={month} setMonth={setMonth} />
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
