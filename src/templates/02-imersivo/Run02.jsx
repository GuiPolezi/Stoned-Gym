import { useState } from 'react'
import { useStore } from '../../store'
import { RunDoneForm } from '../../components/DayPanel'
import { DAYS_SHORT, MONTHS, dow, today, ymd } from '../../lib/dates'
import { hasRun, planFor, runLogFrom } from '../../lib/model'
import { durStr, fmt, paceStr } from '../../lib/calc'

/*
 * Estação 03 — Corrida: a câmera sobe e olha o chão, onde o percurso do mês é um anel de
 * ~4 mil pontos que acende até o % feito (km corridos ÷ km planejados). O HUD traz o mesmo
 * número em texto e a lista das corridas.
 */
export default function Run02({ rm, prog }) {
  const { data, update } = useStore()
  const t = today()
  const k = ymd(t)
  const plan = planFor(data, t)
  const log = data.logs[k]
  const [form, setForm] = useState(false)
  const month = MONTHS[t.getMonth()].toLowerCase()
  const goal = rm.plannedKm >= 0.5

  const save = (f) => {
    update((d) => {
      d.logs[k] = d.logs[k] || {}
      d.logs[k].run = { ...runLogFrom(d, t, f), at: new Date().toISOString() }
    })
    setForm(false)
  }

  return (
    <div className="t2-page t2-run">
      <section className="t2-hud-l" aria-labelledby="t2-run-h">
        <p className="t2-kicker">Estação 03 · Corrida · {month}</p>
        <h1 id="t2-run-h" className="t2-h1">
          {fmt(rm.km, 1)}{goal ? <> de {fmt(rm.plannedKm, 0)}</> : ''} km.
        </h1>
        <p className="t2-lead">
          {goal ? `O anel no chão está ${fmt(prog * 100)}% aceso: cada ponto é um pedaço do percurso planejado do mês.` : 'Sem corridas no plano deste mês: o anel fica apagado.'}
        </p>
        <div className="t2-actions">
          {log?.run
            ? <p className="t2-mono t2-aqua">Hoje: {fmt(log.run.distance, 1)} km em {durStr(log.run.minutes)}</p>
            : <button type="button" className={'t2-btn ' + (hasRun(plan.run) ? 't2-btn-aqua' : 't2-btn-ghost')} onClick={() => setForm(true)}>
              {hasRun(plan.run) ? `Registrar os ${fmt(+plan.run.distance, 1)} km de hoje` : 'Registrar uma corrida extra'}
            </button>}
        </div>
        <dl className="t2-read">
          <div><dt>Corridas</dt><dd>{rm.runs.length}</dd></div>
          <div><dt>Pace médio</dt><dd>{rm.pace ? paceStr(rm.pace) : '—'}<small>{rm.pace ? '/km' : ''}</small></dd></div>
          <div><dt>Kcal</dt><dd>{fmt(rm.kcal)}</dd></div>
          <div><dt>VO₂ (VDOT)</dt><dd>{rm.best ? fmt(rm.best.v, 1) : '—'}</dd></div>
        </dl>
      </section>

      <section className="t2-hud-r" aria-labelledby="t2-runs-h">
        <h2 id="t2-runs-h" className="t2-kicker">Corridas de {month}</h2>
        {rm.runs.length ? (
          <ol className="t2-runs">
            {rm.runs.map((r) => (
              <li key={ymd(r.date)}>
                <span className="t2-mono">{DAYS_SHORT[dow(r.date)]} {r.date.getDate()}</span>
                <span>{r.type || 'Corrida'}</span>
                <span className="t2-mono t2-aqua">{fmt(r.distance, 1)} km</span>
                <span className="t2-mono t2-dim">{durStr(r.minutes)}</span>
              </li>
            ))}
          </ol>
        ) : <p className="t2-dim">Nenhuma corrida registrada ainda.</p>}
      </section>
      {form && <RunDoneForm date={t} plan={plan.run} existing={log?.run} onSave={save} onClose={() => setForm(false)} />}
    </div>
  )
}
