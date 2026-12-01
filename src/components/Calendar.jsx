import { useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { DAYS_SHORT, MONTHS, monthWeeks, today, weekKey, ymd } from '../lib/dates'
import { blockFor, hasGym, hasRun, planFor } from '../lib/model'
import { Icon } from './ui'

export default function Calendar({ data, onDay, month: ctrlMonth, onMonth }) {
  const t = today()
  const [own, setOwn] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const month = ctrlMonth || own
  const setMonth = onMonth || setOwn
  const grid = useRef(null)
  const weeks = monthWeeks(month.y, month.m)
  const curWeek = weekKey(t)

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.cal-cell', { opacity: 0, y: 10, scale: 0.94, duration: 0.5, ease: 'back.out(1.6)', stagger: { each: 0.012, from: 'start' } })
    }, grid)
    return () => ctx.revert()
  }, [month.y, month.m])

  const shift = (n) => {
    const d = new Date(month.y, month.m + n, 1)
    setMonth({ y: d.getFullYear(), m: d.getMonth() })
  }

  return (
    <div className="calendar">
      <div className="cal-head">
        <button className="icon-btn" onClick={() => shift(-1)} aria-label="Mês anterior"><Icon name="chevL" /></button>
        <h3>{MONTHS[month.m]} <span>{month.y}</span></h3>
        <button className="icon-btn" onClick={() => shift(1)} aria-label="Próximo mês"><Icon name="chev" /></button>
      </div>
      <div className="cal-grid" ref={grid}>
        <span className="cal-wk-h">Sem.</span>
        {DAYS_SHORT.map((d) => <span key={d} className="cal-dow">{d}</span>)}
        {weeks.map((w, wi) => {
          const gb = blockFor(data.gym, w[0])
          const rb = blockFor(data.run, w[0])
          const isCur = weekKey(w[0]) === curWeek
          return [
            <div key={'w' + wi} className={'cal-wk' + (isCur ? ' cur' : '')} title={`Musculação: ${gb?.name} · Corrida: ${rb?.name}`}>
              <b>S{wi + 1}</b>
              <i style={{ background: gb?.color }} />
              <i style={{ background: rb?.color, opacity: 0.6 }} />
            </div>,
            ...w.map((d) => {
              const k = ymd(d)
              const log = data.logs[k]
              const p = planFor(data, d)
              const pg = hasGym(p.gym), pr = hasRun(p.run)
              const out = d.getMonth() !== month.m
              const past = d < t
              const missed = past && ((pg && !log?.gym) || (pr && !log?.run)) && !out
              const restDay = !pg && !pr
              const cls = ['cal-cell', out && 'out', k === ymd(t) && 'today', isCur && 'curwk', log?.gym && 'gdone', log?.run && 'rdone', missed && 'missed', restDay && 'rest'].filter(Boolean).join(' ')
              return (
                <button key={k} className={cls} onClick={() => onDay?.(d)}>
                  <span className="cal-n">{d.getDate()}</span>
                  <span className="cal-dots">
                    {pg && <i className={'g' + (log?.gym ? ' on' : '')} />}
                    {pr && <i className={'r' + (log?.run ? ' on' : '')} />}
                    {restDay && <i className="z" />}
                  </span>
                </button>
              )
            }),
          ]
        })}
      </div>
      <div className="cal-legend">
        <span><i className="g on" /> Musculação feita</span>
        <span><i className="r on" /> Corrida feita</span>
        <span><i className="g" /> Planejado</span>
        <span><i className="z" /> Descanso</span>
      </div>
    </div>
  )
}
