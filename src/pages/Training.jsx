import { useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useStore } from '../store'
import { Title } from '../components/ui'
import GymToday from '../components/gym/GymToday'
import GymRoutine from '../components/gym/GymRoutine'
import GymMonth from '../components/gym/GymMonth'
import { blockSummary } from '../components/gym/shared'
import MonthNav from '../components/plan/MonthNav'
import WeekAssign from '../components/plan/WeekAssign'
import RunToday from '../components/run/RunToday'
import RunRoute from '../components/run/RunRoute'
import RunRoutine from '../components/run/RunRoutine'
import RunGains from '../components/run/RunGains'
import { plannedKm, runBlockSummary } from '../components/run/shared'
import { fmt } from '../lib/calc'
import { blockFor } from '../lib/model'
import { MONTHS, today, weekOfMonth } from '../lib/dates'

gsap.registerPlugin(ScrollTrigger)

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

/** Entrada da página: título, subtítulo e cada seção conforme o scroll (receita da Início/Perfil/Dieta/Treinos). */
function useSectionsIn(root, scope, bars) {
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
        tl.from(`.${scope}-head .h-rise`, { yPercent: 110, duration: 1.1 })
          .from(`.${scope}-head .h-sub`, { opacity: 0, y: 12, duration: 0.8 }, 0.15)
        for (const s of gsap.utils.toArray(`.${scope} .h-sec`)) {
          const st = { trigger: s, start: 'top 85%', once: true }
          const from = (sel, vars) => { const els = s.querySelectorAll(sel); if (els.length) gsap.from(els, { ...vars, scrollTrigger: st }) }
          from('.h-rise', { yPercent: 110, duration: 1.1, ease: 'expo.out' })
          from('.h-sub', { opacity: 0, y: 12, duration: 0.8, ease: 'expo.out', delay: 0.15 })
          from('.h-anim', { opacity: 0, y: 28, duration: 0.9, ease: 'expo.out', stagger: 0.05, delay: 0.2, clearProps: 'opacity,transform' })
          from(bars.x, { scaleX: 0, transformOrigin: 'left center', duration: 1, ease: 'power3.out', stagger: 0.04, delay: 0.35 })
          from(bars.y, { scaleY: 0, transformOrigin: 'bottom center', duration: 1, ease: 'power3.out', stagger: 0.06, delay: 0.35 })
        }
      })
    }, root)
    return () => ctx.revert()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Corrida: Hoje → Percurso do mês → Rotina → Semanas do mês → Ganhos do mês (um mês só). Roteiro: docs/roteiro-corrida.md. */
export function Run() {
  const { data } = useStore()
  const t = today()
  const [month, setMonth] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const root = useRef(null)
  const cur = blockFor(data.run, t)
  const km = runBlockSummary(cur).km
  useSectionsIn(root, 'rn', { x: '.rn-kmbar i, .rn-stack i, .rn-tbar-fill', y: '.tr-wbar-fill' })

  return (
    <div className="page rn" ref={root}>
      <header className="rn-head">
        <Title as="h1" className="xl rn-title">Corrida</Title>
        <p className="tr-sub rn-sub h-sub">
          <span>{weekOfMonth(t)}ª semana de {MONTHS[t.getMonth()].toLowerCase()}</span>
          {cur && <span className="dot">bloco <b className="tr-pill tr-c" style={{ '--c': cur.color }}>{cur.name}</b></span>}
          <span className="dot">{fmt(km, 1)} km por semana</span>
        </p>
      </header>
      <RunToday />
      <section className="h-sec rn-route">
        <div className="tr-sec-head">
          <Title>Percurso de {MONTHS[month.m].toLowerCase()}</Title>
          <MonthNav month={month} setMonth={setMonth} />
        </div>
        <p className="pf-sec-sub h-sub">Cada corrida registrada avança o percurso. A meta é a soma dos km planejados no mês.</p>
        <RunRoute y={month.y} m={month.m} />
      </section>
      <RunRoutine />
      <WeekAssign area="run" className="rn-month" month={month} setMonth={setMonth}
        extra={(w) => { const k = plannedKm(data, w); return k > 0 ? <span className="rn-wk-km"><b>{fmt(k, 1)}</b> km</span> : null }} />
      <RunGains y={month.y} m={month.m} />
    </div>
  )
}
