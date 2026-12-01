import { useLayoutEffect, useMemo, useRef } from 'react'
import gsap from 'gsap'
import { addDays, monthWeeks, today, ymd } from '../lib/dates'
import { hasGym, hasRun, planFor } from '../lib/model'
import { MUSCLES } from '../lib/muscles'
import { RUN_LOAD, durStr, fmt, paceStr, riegel, vdot } from '../lib/calc'
import { Bars, Stat } from './ui'

function monthDays(y, m) {
  const out = []
  for (let d = new Date(y, m, 1); d.getMonth() === m; d = addDays(d, 1)) out.push(d)
  return out
}

export function gymMonth(data, y, m) {
  const t = today()
  const days = monthDays(y, m)
  let planned = 0, plannedSoFar = 0
  for (const d of days) if (hasGym(planFor(data, d).gym)) { planned++; if (d <= t) plannedSoFar++ }
  const logs = days.map((d) => data.logs[ymd(d)]?.gym).filter(Boolean)
  const sets = {}
  for (const l of logs) for (const [k, v] of Object.entries(l.sets || {})) sets[k] = (sets[k] || 0) + v
  const weeks = monthWeeks(y, m).map((w, i) => ({ label: 'S' + (i + 1), value: w.filter((d) => d.getMonth() === m && data.logs[ymd(d)]?.gym).length }))
  const elapsedWeeks = Math.max(1, Math.min(days.length, Math.ceil(((y === t.getFullYear() && m === t.getMonth() ? t.getDate() : days.length)) / 7)))
  return {
    count: logs.length, planned, plannedSoFar,
    adherence: plannedSoFar ? (logs.length / plannedSoFar) * 100 : null,
    kcal: logs.reduce((a, l) => a + (l.kcal || 0), 0),
    minutes: logs.reduce((a, l) => a + (l.minutes || 0), 0),
    totalSets: logs.reduce((a, l) => a + (l.totalSets || 0), 0),
    sets, weeks, elapsedWeeks,
  }
}

export function runMonth(data, y, m) {
  const days = monthDays(y, m)
  let plannedKm = 0
  for (const d of days) { const r = planFor(data, d).run; if (hasRun(r)) plannedKm += +r.distance }
  const runs = days.map((d) => ({ date: d, ...data.logs[ymd(d)]?.run })).filter((r) => r.distance)
  const km = runs.reduce((a, r) => a + r.distance, 0)
  const min = runs.reduce((a, r) => a + r.minutes, 0)
  let best = null
  for (const r of runs) { const v = vdot(r.distance, r.minutes); if (v && (!best || v > best.v)) best = { v, run: r } }
  const types = {}
  for (const r of runs) types[r.type] = (types[r.type] || 0) + r.distance
  const load = runs.reduce((a, r) => a + r.distance * (RUN_LOAD[r.type] || 1), 0)
  return {
    runs, km, min, plannedKm, best, types, load,
    kcal: runs.reduce((a, r) => a + (r.kcal || 0), 0),
    pace: km ? min / km : null,
    longest: runs.reduce((a, r) => Math.max(a, r.distance), 0),
    weeks: monthWeeks(y, m).map((w, i) => ({ label: 'S' + (i + 1), value: w.filter((d) => d.getMonth() === m).reduce((a, d) => a + (data.logs[ymd(d)]?.run?.distance || 0), 0) })),
  }
}

export function GymStats({ data, y, m }) {
  const s = useMemo(() => gymMonth(data, y, m), [data, y, m])
  const items = Object.entries(s.sets)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => ({ label: MUSCLES[k]?.label || k, value: Math.round((v / s.elapsedWeeks) * 10) / 10, ref: [10, 20], color: v / s.elapsedWeeks > 20 ? 'var(--red)' : v / s.elapsedWeeks >= 10 ? 'var(--lime)' : 'var(--amber)' }))
  return (
    <div className="stats-block">
      <div className="stats-grid">
        <Stat label="Treinos feitos" value={s.count} hint={`de ${s.planned} planejados no mês`} />
        <Stat label="Aderência" value={s.adherence} suffix="%" hint="feitos ÷ planejados até hoje" accent="var(--cyan)" />
        <Stat label="Calorias (estim.)" value={s.kcal} suffix=" kcal" hint="METs do Compêndio 2024" accent="var(--amber)" />
        <Stat label="Tempo treinando" value={s.minutes / 60} decimals={1} suffix=" h" />
        <Stat label="Séries totais" value={s.totalSets} />
        <Stat label="≈ Gordura equivalente" value={(s.kcal / 7700) * 1000} suffix=" g" hint="kcal ÷ 7.700 (aprox.)" accent="var(--red)" />
      </div>
      <div className="stats-charts">
        <div className="chart-card">
          <h4>Séries por semana, por músculo</h4>
          <p className="muted small">Faixa clara = 10–20 séries/semana, referência comum para hipertrofia.</p>
          {items.length ? <Bars items={items} max={Math.max(24, ...items.map((i) => i.value))} /> : <p className="empty">Marque treinos como feitos para ver o volume.</p>}
        </div>
        <div className="chart-card">
          <h4>Treinos por semana</h4>
          <Bars items={s.weeks} horizontal={false} max={Math.max(6, ...s.weeks.map((w) => w.value))} />
        </div>
      </div>
    </div>
  )
}

export function RunStats({ data, y, m }) {
  const s = useMemo(() => runMonth(data, y, m), [data, y, m])
  const prev = useMemo(() => { const d = new Date(y, m - 1, 1); return runMonth(data, d.getFullYear(), d.getMonth()) }, [data, y, m])
  const delta = s.best && prev.best ? s.best.v - prev.best.v : null
  const preds = s.best ? [[5, '5 km'], [10, '10 km'], [21.0975, 'Meia'], [42.195, 'Maratona']].map(([d, l]) => ({ l, t: riegel(s.best.run.distance, s.best.run.minutes, d), d })) : []
  return (
    <div className="stats-block">
      <div className="stats-grid">
        <Stat label="Distância" value={s.km} decimals={1} suffix=" km" hint={`meta do mês: ${fmt(s.plannedKm, 1)} km`} accent="var(--cyan)" />
        <Stat label="Corridas" value={s.runs.length} hint={`maior: ${fmt(s.longest, 1)} km`} />
        <Stat label="Tempo correndo" value={s.min / 60} decimals={1} suffix=" h" hint={`pace médio ${paceStr(s.pace)}/km`} />
        <Stat label="Calorias (estim.)" value={s.kcal} suffix=" kcal" hint="equação metabólica ACSM" accent="var(--amber)" />
        <Stat label="VO₂ (VDOT) do mês" value={s.best?.v} decimals={1} hint={delta != null ? `${delta >= 0 ? '+' : ''}${fmt(delta, 1)} vs mês anterior` : 'melhor corrida ≥ 8 min'} accent="var(--lime)" />
        <Stat label="Carga de treino" value={s.load} hint="km × intensidade do tipo" accent="var(--violet)" />
      </div>
      <div className="stats-charts">
        <div className="chart-card">
          <h4>Km por semana</h4>
          <Bars items={s.weeks} horizontal={false} unit="" color="var(--cyan)" />
        </div>
        <div className="chart-card">
          <h4>Km por tipo de treino</h4>
          {Object.keys(s.types).length ? <Bars items={Object.entries(s.types).map(([k, v]) => ({ label: k, value: Math.round(v * 10) / 10 }))} unit=" km" color="var(--cyan)" /> : <p className="empty">Nenhuma corrida registrada neste mês.</p>}
        </div>
        <div className="chart-card">
          <h4>Previsão de provas</h4>
          <p className="muted small">Pela sua melhor corrida do mês (fórmula de Riegel).</p>
          {preds.length ? (
            <div className="preds">{preds.map((p) => <div key={p.l}><span>{p.l}</span><b>{durStr(p.t)}</b><em>{paceStr(p.t / p.d)}/km</em></div>)}</div>
          ) : <p className="empty">Registre uma corrida com tempo para ver previsões.</p>}
        </div>
      </div>
    </div>
  )
}

/* ------------- percurso que cresce com os km corridos ------------- */
function rng(seed) {
  let s = seed % 2147483647
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
export function RunRoute({ data, y, m }) {
  const s = useMemo(() => runMonth(data, y, m), [data, y, m])
  const goal = Math.max(s.plannedKm, s.km, 1)
  const W = 1000, H = 190
  const d = useMemo(() => {
    const r = rng(y * 100 + m + 7)
    const pts = []
    const n = 9
    for (let i = 0; i <= n; i++) pts.push([40 + (i / n) * (W - 80), H / 2 + (r() - 0.5) * (H - 70) * (i === 0 || i === n ? 0.3 : 1)])
    let p = `M${pts[0][0]},${pts[0][1]}`
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]
      const cx = (x0 + x1) / 2
      p += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`
    }
    return p
  }, [y, m])
  const path = useRef(null)
  const prog = useRef(null)
  const runner = useRef(null)
  const markers = useRef(null)

  useLayoutEffect(() => {
    const el = path.current
    if (!el) return
    const L = el.getTotalLength()
    const f = Math.min(1, s.km / goal)
    prog.current.style.strokeDasharray = `${L}`
    const o = { f: 0 }
    const place = () => {
      const pt = el.getPointAtLength(L * o.f)
      runner.current.setAttribute('transform', `translate(${pt.x} ${pt.y})`)
      prog.current.style.strokeDashoffset = `${L * (1 - o.f)}`
    }
    place()
    const tw = gsap.to(o, { f, duration: 2.2, ease: 'power2.inOut', delay: 0.2, onUpdate: place })
    // marcadores
    let cum = 0
    const g = markers.current
    g.innerHTML = ''
    s.runs.forEach((r) => {
      cum += r.distance
      const pt = el.getPointAtLength(L * Math.min(1, cum / goal))
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'g')
      c.setAttribute('transform', `translate(${pt.x} ${pt.y})`)
      c.innerHTML = `<circle r="5" class="cp" /><text y="-12" text-anchor="middle" class="cp-t">${r.date.getDate()}/${r.date.getMonth() + 1}</text>`
      g.appendChild(c)
    })
    gsap.from(g.children, { scale: 0, opacity: 0, transformOrigin: 'center', duration: 0.5, stagger: 0.12, delay: 0.5, ease: 'back.out(2)' })
    return () => tw.kill()
  }, [d, s, goal])

  return (
    <div className="route">
      <div className="route-head">
        <div>
          <span className="eyebrow">Percurso do mês</span>
          <h3><b>{fmt(s.km, 1)}</b> / {fmt(goal, 1)} km</h3>
        </div>
        <div className="route-pct">{fmt(Math.min(100, (s.km / goal) * 100))}%</div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="route-svg" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="rg" x1="0" x2="1"><stop offset="0" style={{ stopColor: 'var(--cyan)' }} /><stop offset="1" style={{ stopColor: 'var(--lime)' }} /></linearGradient>
          <filter id="glow"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <path d={d} className="route-base" />
        <path d={d} className="route-dash" />
        <path ref={path} d={d} fill="none" stroke="none" />
        <path ref={prog} d={d} className="route-prog" filter="url(#glow)" />
        <g ref={markers} />
        <g ref={runner}><circle r="11" className="runner-halo" /><circle r="6" className="runner" /></g>
        <text x={W - 40} y={22} textAnchor="end" className="finish">🏁 {fmt(goal, 0)} km</text>
      </svg>
    </div>
  )
}

