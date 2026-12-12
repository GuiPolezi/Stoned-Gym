import { useLayoutEffect, useMemo, useRef } from 'react'
import gsap from 'gsap'
import { useStore } from '../../store'
import { MONTHS, monthWeeks, today, weekKey, ymd } from '../../lib/dates'
import { hasGym, planFor } from '../../lib/model'
import { fmt } from '../../lib/calc'
import { MUSCLES } from '../../lib/muscles'
import { gymMonth } from '../Stats'
import { Icon, Kpi, Title } from '../ui'
import { reduced } from './shared'

const MON = MONTHS.map((m) => m.slice(0, 3).toLowerCase())
const range = (a, b) => (a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${MON[b.getMonth()]}` : `${a.getDate()} ${MON[a.getMonth()]} – ${b.getDate()} ${MON[b.getMonth()]}`)

/** Seletor único ‹ Mês › (vale para Semanas e Ganhos). */
function MonthNav({ month, setMonth }) {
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

/** Semanas do mês (bloco de cada semana) + Ganhos do mês, com o mesmo mês. */
export default function GymMonth({ month, setMonth }) {
  const { data, update } = useStore()
  const G = data.gym
  const t = today()
  const curWk = weekKey(t)
  const def = G.blocks.find((b) => b.id === G.defaultBlock) || G.blocks[0]
  const weeks = monthWeeks(month.y, month.m)
  const list = useRef(null)

  // trocar de mês: as linhas entram de novo
  const first = useRef(true)
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return }
    if (reduced() || !list.current) return
    const ctx = gsap.context(() => gsap.from('.tr-wk', { y: 12, opacity: 0, duration: 0.45, ease: 'expo.out', stagger: 0.04, clearProps: 'opacity,transform' }), list)
    return () => ctx.revert()
  }, [month.y, month.m])

  const setWeek = (k, v) => update((d) => { if (v) d.gym.weekAssign[k] = v; else delete d.gym.weekAssign[k] })

  return (
    <>
      <section className="h-sec tr-month">
        <div className="tr-sec-head">
          <Title>Semanas de {MONTHS[month.m].toLowerCase()}</Title>
          <MonthNav month={month} setMonth={setMonth} />
        </div>
        <p className="pf-sec-sub h-sub">Sem escolha, a semana segue o bloco padrão (<b>{def?.name}</b>).</p>
        <ol className="tr-wks" ref={list}>
          {weeks.map((w, i) => {
            const k = ymd(w[0])
            const val = G.weekAssign[k] || ''
            const eff = G.blocks.find((b) => b.id === (val || G.defaultBlock)) || def
            const past = w[0] <= t
            let planned = 0, done = 0
            for (const d of w) {
              if (hasGym(planFor(data, d).gym)) planned++
              if (data.logs[ymd(d)]?.gym) done++
            }
            const isNow = k === curWk
            return (
              <li key={k} className={'tr-wk tr-c h-anim' + (isNow ? ' is-now' : '') + (w[6] < t ? ' is-past' : '')} style={{ '--c': eff?.color }}>
                <span className="tr-wk-n">S{i + 1}</span>
                <span className="tr-wk-d">
                  <b>{range(w[0], w[6])}</b>
                  {isNow && <em>agora</em>}
                </span>
                <span className="tr-wk-sel pf-input">
                  <i className="tr-wk-dot" aria-hidden="true" />
                  <select value={val} onChange={(e) => setWeek(k, e.target.value)} aria-label={`Bloco da semana ${i + 1} (${range(w[0], w[6])})`}>
                    <option value="">Padrão · {def?.name}</option>
                    {G.blocks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </span>
                <span className={'tr-wk-c' + (past && planned && done >= planned ? ' full' : '')}>
                  {past ? <><b>{done}/{planned}</b> feitos</> : <><b>{planned}</b> {planned === 1 ? 'treino' : 'treinos'}</>}
                </span>
              </li>
            )
          })}
        </ol>
      </section>
      <Gains data={data} y={month.y} m={month.m} />
    </>
  )
}

/* ---------- ganhos do mês ---------- */
function Gains({ data, y, m }) {
  const s = useMemo(() => gymMonth(data, y, m), [data, y, m])
  const items = Object.entries(s.sets)
    .map(([k, v]) => ({ k, label: MUSCLES[k]?.label || k, value: Math.round((v / s.elapsedWeeks) * 10) / 10 }))
    .sort((a, b) => b.value - a.value)
  const max = Math.max(24, ...items.map((i) => i.value))
  const wmax = Math.max(4, ...s.weeks.map((w) => w.value))
  const pct = (v) => `${Math.min(100, (v / max) * 100)}%`
  const box = useRef(null)

  // trocar de mês: barras crescem de novo (a entrada por scroll fica com a página)
  const first = useRef(true)
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return }
    if (reduced() || !box.current) return
    const ctx = gsap.context(() => {
      gsap.from('.tr-bar-fill', { scaleX: 0, transformOrigin: 'left center', duration: 0.9, ease: 'power3.out', stagger: 0.04 })
      gsap.from('.tr-wbar-fill', { scaleY: 0, transformOrigin: 'bottom center', duration: 0.9, ease: 'power3.out', stagger: 0.06 })
    }, box)
    return () => ctx.revert()
  }, [y, m])

  return (
    <section className="h-sec tr-gains" ref={box}>
      <Title>Ganhos do mês</Title>
      <p className="pf-sec-sub h-sub"><b>{MONTHS[m]} de {y}</b> · estimativas a partir dos treinos marcados como feitos.</p>
      <div className="h-stats tr-kpis">
        <Kpi label="Treinos feitos" value={s.count} hint={`de ${s.planned} planejados no mês`} color="var(--lime)" />
        <Kpi label="Aderência" value={s.adherence} suffix="%" hint="feitos ÷ planejados até hoje" color="var(--text)" />
        <Kpi label="Calorias" value={s.kcal} suffix=" kcal" hint="METs do Compêndio 2024" color="var(--amber)" />
        <Kpi label="Tempo treinando" value={s.minutes / 60} decimals={1} suffix=" h" hint={s.count ? `~${fmt(s.minutes / s.count)} min por treino` : 'estimado pelas séries'} color="var(--text)" />
        <Kpi label="Séries totais" value={s.totalSets} hint={s.count ? `~${fmt(s.totalSets / s.count)} por treino` : '—'} color="var(--lime)" />
        <Kpi label="≈ Gordura equivalente" value={(s.kcal / 7700) * 1000} suffix=" g" hint="kcal ÷ 7.700 (aprox.)" color="var(--amber)" />
      </div>

      <div className="tr-vol">
        <div className="h-card tr-vol-card h-anim">
          <div className="tr-vol-head">
            <h3>Séries por semana, por músculo</h3>
            <p>Faixa marcada = <b>10–20 séries/semana</b>, referência comum para hipertrofia.</p>
          </div>
          {items.length ? (
            <>
              <ul className="tr-bars">
                {items.map((it) => {
                  const st = it.value > 20 ? 'over' : it.value >= 10 ? 'in' : 'under'
                  return (
                    <li key={it.k} className={'tr-bar ' + st}>
                      <span className="tr-bar-l">{it.label}</span>
                      <span className="tr-bar-t">
                        <i className="tr-band" style={{ left: pct(10), width: `calc(${pct(20)} - ${pct(10)})` }} aria-hidden="true" />
                        <i className="tr-bar-fill" style={{ width: pct(it.value) }} />
                      </span>
                      <b className="tr-bar-v">{fmt(it.value, 1)}</b>
                    </li>
                  )
                })}
              </ul>
              <ul className="tr-legend" aria-label="Legenda">
                <li className="under"><i />abaixo de 10</li>
                <li className="in"><i />na faixa</li>
                <li className="over"><i />acima de 20</li>
              </ul>
            </>
          ) : <p className="tr-empty">Marque treinos como feitos para ver o volume por músculo.</p>}
        </div>

        <div className="h-card tr-vol-card h-anim">
          <div className="tr-vol-head">
            <h3>Treinos por semana</h3>
            <p>{s.count ? <>Média de <b>{fmt(s.count / s.elapsedWeeks, 1)}</b> por semana</> : 'Nenhum treino feito neste mês ainda.'}</p>
          </div>
          <div className="tr-wbars" role="img" aria-label={s.weeks.map((w) => `${w.label}: ${w.value}`).join(', ')}>
            {s.weeks.map((w) => (
              <div key={w.label} className="tr-wbar">
                <b>{w.value || ''}</b>
                <span className="tr-wbar-t"><i className="tr-wbar-fill" style={{ height: `${(w.value / wmax) * 100}%` }} /></span>
                <span>{w.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
