import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useStore } from '../../store'
import { MONTHS, addDays, today, ymd } from '../../lib/dates'
import { hasRun, planFor } from '../../lib/model'
import { durStr, fmt, paceStr } from '../../lib/calc'
import { runMonth } from '../Stats'
import { Counter, Icon } from '../ui'
import { reduced } from '../plan/shared'
import { plannedKmSoFar, runMeta, zColor } from './shared'

gsap.registerPlugin(ScrollTrigger)

const MON = MONTHS.map((x) => x.slice(0, 3).toLowerCase())

function rng(seed) {
  let s = seed % 2147483647
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

/**
 * Trilha no tamanho real do cartão (viewBox = px): nós ∝ largura, mesma semente por mês.
 * Devolve o `d` do SVG e `at(f)`, o ponto a uma fração f do comprimento (tabela de comprimentos amostrada),
 * para posicionar marcadores no próprio JSX.
 */
function buildRoute(w, h, seed) {
  const padX = Math.min(40, Math.max(22, w * 0.04))
  const top = 44, bot = 34
  const n = Math.max(4, Math.min(10, Math.round(w / 120)))
  const r = rng(seed)
  const mid = top + (h - top - bot) / 2
  const amp = h - top - bot
  const pts = []
  for (let i = 0; i <= n; i++) pts.push([padX + (i / n) * (w - 2 * padX), mid + (r() - 0.5) * amp * (i === 0 || i === n ? 0.3 : 1)])
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`
  const lut = [{ x: pts[0][0], y: pts[0][1], l: 0 }]
  let L = 0
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]
    const cx = (x0 + x1) / 2
    d += ` C${cx.toFixed(1)},${y0.toFixed(1)} ${cx.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`
    let px = x0, py = y0
    for (let k = 1; k <= 32; k++) {
      const t = k / 32, u = 1 - t
      const x = u * u * u * x0 + 3 * u * u * t * cx + 3 * u * t * t * cx + t * t * t * x1
      const y = u * u * u * y0 + 3 * u * u * t * y0 + 3 * u * t * t * y1 + t * t * t * y1
      L += Math.hypot(x - px, y - py)
      lut.push({ x, y, l: L })
      px = x; py = y
    }
  }
  const at = (f) => {
    const target = Math.max(0, Math.min(1, f)) * L
    let lo = 0, hi = lut.length - 1
    while (hi - lo > 1) { const mi = (lo + hi) >> 1; if (lut[mi].l < target) lo = mi; else hi = mi }
    const a = lut[lo], b = lut[hi]
    const k = b.l > a.l ? (target - a.l) / (b.l - a.l) : 0
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }
  }
  return { d, at }
}

const dayLabel = (d) => `${d.getDate()} ${MON[d.getMonth()]}`

/** Percurso do mês: avança com os km corridos até a meta (soma dos km planejados no mês). */
export default function RunRoute({ y, m }) {
  const { data } = useStore()
  const s = useMemo(() => runMonth(data, y, m), [data, y, m])
  const t = today()
  const monthStart = new Date(y, m, 1)
  const monthEnd = new Date(y, m + 1, 0)
  const isCur = y === t.getFullYear() && m === t.getMonth()
  const goal = Math.max(s.plannedKm, s.km, 1)
  const f = Math.min(1, s.km / goal)
  const soFar = useMemo(() => (isCur ? plannedKmSoFar(data, y, m, t) : 0), [data, y, m, isCur]) // eslint-disable-line react-hooks/exhaustive-deps
  const tipId = useId()

  const box = useRef(null)
  const prog = useRef(null)
  const runner = useRef(null)
  const svg = useRef(null)
  const [size, setSize] = useState(null)
  const [tip, setTip] = useState(null)

  // tamanho real do cartão → viewBox
  useLayoutEffect(() => {
    const el = box.current
    const read = () => {
      const r = el.getBoundingClientRect()
      const w = Math.round(r.width), h = Math.round(r.height)
      if (w > 0 && h > 0) setSize((p) => (p && p.w === w && p.h === h ? p : { w, h }))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const geo = useMemo(() => (size ? buildRoute(size.w, size.h, y * 100 + m + 7) : null), [size, y, m])

  // marcadores: corridas feitas (cor do tipo) e planejadas futuras (vazadas), na distância acumulada
  const marks = useMemo(() => {
    if (!geo) return []
    const out = []
    let cum = 0
    for (const r of s.runs) {
      cum += r.distance
      out.push({ k: ymd(r.date), date: r.date, f: cum / goal, done: true, run: r })
    }
    for (let d = monthStart; d <= monthEnd; d = addDays(d, 1)) {
      if (d <= t || data.logs[ymd(d)]?.run) continue
      const p = planFor(data, d).run
      if (!hasRun(p)) continue
      cum += +p.distance
      out.push({ k: ymd(d), date: d, f: Math.min(1, cum / goal), done: false, run: { type: p.type, distance: +p.distance, pace: p.pace } })
    }
    // rótulo do dia alternando acima/abaixo; some se encostar no anterior do mesmo lado
    const last = { up: -1e9, down: -1e9 }
    out.forEach((mk, i) => {
      const pt = geo.at(mk.f)
      mk.x = pt.x; mk.y = pt.y
      mk.side = i % 2 ? 'down' : 'up'
      mk.label = Math.abs(pt.x - last[mk.side]) >= 26
      if (mk.label) last[mk.side] = pt.x
    })
    return out
  }, [geo, s, goal, data]) // eslint-disable-line react-hooks/exhaustive-deps

  // progresso + corredor: de 0 na entrada (ou ao trocar de mês), do valor anterior quando muda
  const shown = useRef({ f: 0 })
  const monthKey = useRef(null)
  const entered = useRef(false)
  useLayoutEffect(() => {
    const el = prog.current
    if (!geo || !el) return
    const L = el.getTotalLength()
    const o = shown.current
    const place = () => {
      const pt = el.getPointAtLength(L * o.f)
      runner.current?.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`)
      el.style.strokeDasharray = `${L} ${L}`
      el.style.strokeDashoffset = `${L * (1 - o.f)}`
    }
    const mk = y * 12 + m
    const newMonth = monthKey.current !== mk
    if (newMonth) { monthKey.current = mk; o.f = 0 }
    if (reduced()) { o.f = f; place(); entered.current = true; return }
    place()
    if (Math.abs(o.f - f) < 1e-4) return
    const tw = gsap.to(o, {
      f, duration: newMonth ? 2 : 1.2, ease: 'power2.inOut', onUpdate: place, onStart: () => { entered.current = true },
      ...(entered.current ? {} : { scrollTrigger: { trigger: box.current, start: 'top 85%', once: true } }),
    })
    return () => tw.kill()
  }, [geo, f, y, m])

  // marcadores entram em stagger (entrada e troca de mês)
  const ready = !!geo
  useLayoutEffect(() => {
    if (!ready || reduced() || !svg.current) return
    const dots = svg.current.querySelectorAll('.rn-mk-dot')
    if (!dots.length) return
    const tw = gsap.from(dots, { scale: 0, transformOrigin: '50% 50%', duration: 0.5, ease: 'back.out(2.2)', stagger: 0.05, delay: 0.3,
      scrollTrigger: { trigger: box.current, start: 'top 85%', once: true } })
    return () => { tw.scrollTrigger?.kill(); tw.progress(1).kill() }
  }, [ready, y, m])

  const left = Math.max(0, s.plannedKm - s.km)
  const diff = s.km - soFar
  const pace = !isCur ? (monthEnd < t ? 'mês encerrado' : 'ainda não começou')
    : Math.abs(diff) < 0.5 ? 'no ritmo' : diff > 0 ? `${fmt(diff, 1)} km à frente` : `${fmt(-diff, 1)} km atrás`
  const end = geo?.at(1)
  const start = geo?.at(0)

  const tipFor = (mk) => {
    const r = mk.run
    const head = `${dayLabel(mk.date)} · ${r.type}`
    const body = mk.done ? `${fmt(r.distance, 1)} km · ${durStr(r.minutes)} · ${paceStr(r.minutes / r.distance)}/km` : `planejada · ${fmt(r.distance, 1)} km${r.pace ? ` · alvo ${r.pace}/km` : ''}`
    return { head, body }
  }
  const show = (mk) => setTip({ ...tipFor(mk), x: mk.x, y: mk.y, k: mk.k })

  return (
    <div className="h-card rn-route-card h-anim">
      <div className="rn-route-head">
        <p className="rn-route-km"><b><Counter value={s.km} decimals={1} /></b> <span>/ {fmt(s.plannedKm, 1)} km</span></p>
        <p className="tr-meta rn-route-meta">
          <span><b>{fmt(s.plannedKm ? (s.km / s.plannedKm) * 100 : 0)}%</b> da meta</span>
          {s.plannedKm > 0 && <span className="dot">{left > 0 ? `faltam ${fmt(left, 1)} km` : 'meta batida'}</span>}
          <span className={'dot rn-pace-st' + (isCur && diff <= -0.5 ? ' behind' : '')}>{pace}</span>
        </p>
      </div>
      <div className="rn-route-box" ref={box} onMouseLeave={() => setTip(null)}>
        {geo && (
          <svg ref={svg} className="rn-route-svg" viewBox={`0 0 ${size.w} ${size.h}`} width={size.w} height={size.h} role="img"
            aria-label={`Percurso de ${MONTHS[m].toLowerCase()}: ${fmt(s.km, 1)} de ${fmt(s.plannedKm, 1)} km, ${s.runs.length} ${s.runs.length === 1 ? 'corrida' : 'corridas'}`}>
            <path className="rn-trail" d={geo.d} />
            <path className="rn-trail-dash" d={geo.d} />
            <path className="rn-prog" ref={prog} d={geo.d} />
            <g transform={`translate(${start.x} ${start.y})`} className="rn-start" aria-hidden="true">
              <circle r="5" />
              <text y="22" textAnchor="start" x="-4">Início</text>
            </g>
            <g transform={`translate(${end.x} ${end.y})`} className="rn-flag" aria-hidden="true">
              <circle r="7" />
              <g transform="translate(-9 -36)"><Icon name="target" size={18} stroke={2.2} /></g>
              <text y="-42" x="10" textAnchor="end">Meta {fmt(s.plannedKm, 0)} km</text>
            </g>
            {marks.map((mk) => {
              const meta = runMeta(mk.run.type)
              const { head, body } = tipFor(mk)
              return (
                <g key={mk.k} transform={`translate(${mk.x.toFixed(1)} ${mk.y.toFixed(1)})`} className={'rn-mk' + (mk.done ? ' done' : ' plan')} style={{ '--z': zColor(mk.run.type) }}
                  tabIndex={0} role="img" aria-label={`${head}, ${body}, zona ${meta.z}`} aria-describedby={tip?.k === mk.k ? tipId : undefined}
                  onMouseEnter={() => show(mk)} onFocus={() => show(mk)} onBlur={() => setTip(null)}>
                  <circle className="rn-mk-hit" r="14" />
                  <circle className="rn-mk-dot" r={mk.done ? 6.5 : 5} />
                  {mk.label && <text y={mk.side === 'up' ? -14 : 24} textAnchor="middle">{mk.date.getDate()}</text>}
                </g>
              )
            })}
            <g ref={runner} className="rn-runner" aria-hidden="true">
              <circle className="rn-runner-halo" r="15" />
              <circle className="rn-runner-dot" r="8" />
            </g>
          </svg>
        )}
        {tip && (
          <div className={'rn-tip' + (tip.y < 90 ? ' flip' : '')} id={tipId} role="tooltip"
            style={{ left: Math.max(70, Math.min(tip.x, (size?.w || 0) - 70)), top: tip.y }}>
            <b>{tip.head}</b><span>{tip.body}</span>
          </div>
        )}
        {!s.plannedKm && !s.km && <p className="rn-route-empty">Nenhuma corrida planejada neste mês. Ajuste a rotina ou escolha um bloco em <b>Semanas</b>.</p>}
      </div>
      <ul className="rn-route-leg" aria-label="Legenda">
        <li><i className="done" />corrida feita (cor do tipo)</li>
        <li><i className="plan" />planejada</li>
        <li><i className="runner" />você está aqui</li>
      </ul>
    </div>
  )
}
