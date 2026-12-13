import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { useStore } from '../../store'
import { MONTHS, monthWeeks, today, weekKey, ymd } from '../../lib/dates'
import { planFor } from '../../lib/model'
import { Title } from '../ui'
import MonthNav from './MonthNav'
import { AREA, reduced, weekRange } from './shared'

/**
 * "Semanas de <mês>": qual bloco vale em cada semana (data[area].weekAssign[segunda]; vazio = bloco padrão),
 * com feitos/planejados das semanas que já começaram. `extra(semana, planos)` acrescenta algo à contagem (ex.: km).
 */
export default function WeekAssign({ area, month, setMonth, className = '', extra }) {
  const { data, update } = useStore()
  const A = data[area]
  const cfg = AREA[area]
  const t = today()
  const curWk = weekKey(t)
  const def = A.blocks.find((b) => b.id === A.defaultBlock) || A.blocks[0]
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

  const setWeek = (k, v) => update((d) => { if (v) d[area].weekAssign[k] = v; else delete d[area].weekAssign[k] })

  return (
    <section className={'h-sec tr-month' + (className ? ' ' + className : '')}>
      <div className="tr-sec-head">
        <Title>Semanas de {MONTHS[month.m].toLowerCase()}</Title>
        <MonthNav month={month} setMonth={setMonth} />
      </div>
      <p className="pf-sec-sub h-sub">Sem escolha, a semana segue o bloco padrão (<b>{def?.name}</b>).</p>
      <ol className="tr-wks" ref={list}>
        {weeks.map((w, i) => {
          const k = ymd(w[0])
          const val = A.weekAssign[k] || ''
          const eff = A.blocks.find((b) => b.id === (val || A.defaultBlock)) || def
          const past = w[0] <= t
          const plans = w.map((d) => planFor(data, d)[area])
          let planned = 0, done = 0
          w.forEach((d, j) => {
            // só conta como feito o que estava planejado (sessão extra num dia de descanso não vira "5/4")
            if (cfg.has(plans[j])) { planned++; if (data.logs[ymd(d)]?.[area]) done++ }
          })
          const isNow = k === curWk
          return (
            <li key={k} className={'tr-wk tr-c h-anim' + (isNow ? ' is-now' : '') + (w[6] < t ? ' is-past' : '')} style={{ '--c': eff?.color }}>
              <span className="tr-wk-n">S{i + 1}</span>
              <span className="tr-wk-d">
                <b>{weekRange(w[0], w[6])}</b>
                {isNow && <em>agora</em>}
              </span>
              <span className="tr-wk-sel pf-input">
                <i className="tr-wk-dot" aria-hidden="true" />
                <select value={val} onChange={(e) => setWeek(k, e.target.value)} aria-label={`Bloco da semana ${i + 1} (${weekRange(w[0], w[6])})`}>
                  <option value="">Padrão · {def?.name}</option>
                  {A.blocks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </span>
              <span className={'tr-wk-c' + (past && planned && done >= planned ? ' full' : '')}>
                {past ? <><b>{done}/{planned}</b> {cfg.doneMany}</> : <><b>{planned}</b> {planned === 1 ? cfg.one : cfg.many}</>}
                {extra?.(w, plans)}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
