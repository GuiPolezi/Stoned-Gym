import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../../store'
import { useTplInfo } from '../shared/info'
import { SCREENS, exitToApp, go as goRoute } from '../shared/routes'
import { gsap } from '../shared/motion'
import { useFocusTrap } from '../shared/a11y'
import { ThemeToggle } from '../../components/ui'
import { runMonth } from '../../components/Stats'
import { DAYS, addDays, dow, mondayOf, today } from '../../lib/dates'
import { planFor } from '../../lib/model'
import { fmt } from '../../lib/calc'
import { routePath } from './route'

/*
 * Menu do T01: overlay em tela cheia. Os 5 itens entram em serifa gigante, linha a linha,
 * revelados por máscara. Passar por "Corrida" desenha o percurso real do mês ao fundo;
 * por "Treinos", a semana com o treino de cada dia. Foco preso, Esc fecha, foco volta ao botão.
 */

function PreviewRun({ data, reduce }) {
  const t = today()
  const s = useMemo(() => runMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const goal = Math.max(s.plannedKm, s.km, 1)
  const path = useRef(null)
  const d = useMemo(() => routePath(t.getFullYear(), t.getMonth(), 1000, 420), []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = path.current
    if (!el) return undefined
    const L = el.getTotalLength()
    const end = L * (1 - Math.min(1, s.km / goal))
    // reduced motion: o traço já nasce no ponto final
    if (reduce) { el.style.strokeDasharray = `${L}`; el.style.strokeDashoffset = `${end}`; return undefined }
    const tw = gsap.fromTo(el, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: end, duration: 1.2, ease: 't1-reveal' })
    return () => tw.kill()
  }, [s.km, goal, reduce])
  return (
    <figure className="t1-pv">
      <svg viewBox="0 0 1000 420" preserveAspectRatio="xMidYMid meet">
        <path d={d} className="t1-pv-base" />
        <path d={d} ref={path} className="t1-pv-run" />
      </svg>
      <figcaption><b>{fmt(s.km, 1)} km</b>{s.plannedKm >= 0.5 && <> de {fmt(s.plannedKm, 0)}</>} neste mês · {s.runs.length} {s.runs.length === 1 ? 'corrida' : 'corridas'}</figcaption>
    </figure>
  )
}

function PreviewGym({ data }) {
  const mon = mondayOf(today())
  const t = dow(today())
  return (
    <figure className="t1-pv t1-pv-week">
      <ol>
        {DAYS.map((name, i) => {
          const g = planFor(data, addDays(mon, i)).gym
          const rest = !g || g.rest || !g.exercises?.length
          return (
            <li key={name} className={(i === t ? 'is-today' : '') + (rest ? ' is-rest' : '')}>
              <span>{name.slice(0, 3)}</span>
              <b>{rest ? 'descanso' : g.title || 'treino'}</b>
            </li>
          )
        })}
      </ol>
      <figcaption>A semana da rotina, de segunda a domingo</figcaption>
    </figure>
  )
}

export default function Overlay01({ open, onClose, screen, go, reduce }) {
  const { data, user } = useStore()
  const { demo } = useTplInfo()
  const ref = useRef(null)
  const [peek, setPeek] = useState(null)
  useFocusTrap(ref, open, onClose)

  // entrada: fundo desce (scaleY), itens sobem de dentro da máscara, linha a linha
  useLayoutEffect(() => {
    if (!open || reduce || !ref.current) return undefined
    const q = gsap.utils.selector(ref.current)
    const ctx = gsap.context(() => {
      gsap.timeline()
        .fromTo(q('.t1-ov-bg'), { scaleY: 0 }, { scaleY: 1, duration: 0.6, ease: 't1-wipe', transformOrigin: '50% 0%' })
        .fromTo(q('.t1-ov-item > span'), { yPercent: 110 }, { yPercent: 0, duration: 0.8, ease: 't1-reveal', stagger: 0.08 }, 0.25)
        .fromTo(q('.t1-ov-side > *'), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5, ease: 't1-reveal', stagger: 0.05 }, 0.5)
    }, ref)
    return () => ctx.revert()
  }, [open, reduce])

  if (!open) return null
  const name = data.profile.name || user
  return (
    <div className="t1-overlay" id="t1-overlay" role="dialog" aria-modal="true" aria-label="Menu" ref={ref}>
      <div className="t1-ov-bg" aria-hidden="true" />
      <div className="t1-ov-top">
        <span className="t1-word" aria-hidden="true">Stoned <em>Gym</em></span>
        <button type="button" className="t1-menubtn" onClick={onClose}>Fechar <span aria-hidden="true">×</span></button>
      </div>
      <div className="t1-ov-grid">
        <nav aria-label="Principal" className="t1-ov-nav">
          <ol>
            {SCREENS.map(([k, , label], i) => (
              <li key={k}>
                <button
                  type="button" className="t1-ov-item" aria-current={screen === k ? 'page' : undefined}
                  onClick={() => go(k)}
                  onPointerEnter={() => setPeek(k)} onFocus={() => setPeek(k)}
                  onPointerLeave={() => setPeek(null)} onBlur={() => setPeek(null)}
                >
                  <span><small aria-hidden="true">{String(i + 1).padStart(2, '0')}</small>{label}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <div className="t1-ov-peek" aria-hidden="true">
          {peek === 'run' && <PreviewRun data={data} reduce={reduce} />}
          {peek === 'gym' && <PreviewGym data={data} />}
        </div>
        <aside className="t1-ov-side" aria-label="Conta">
          <div>
            <p className="t1-label">Leitor</p>
            <p className="t1-ov-me">{name}<br /><span>{demo ? 'conta de demonstração' : '@' + user}</span></p>
          </div>
          <div>
            <p className="t1-label">Edição</p>
            <p className="t1-ov-me"><span>{demo ? 'Demonstração' : 'Prévia'} · nada do que você fizer aqui é salvo</span></p>
          </div>
          <ThemeToggle label className="t1-theme" />
          <button type="button" className="t1-link" onClick={() => goRoute({})}>Galeria de templates</button>
          <button type="button" className="t1-link" onClick={exitToApp}>Sair do template</button>
        </aside>
      </div>
    </div>
  )
}
