import { useRef, useState } from 'react'
import { useStore } from '../../store'
import { DAYS, DAYS_SHORT, addDays, dow, fmtDate, mondayOf, today, ymd } from '../../lib/dates'
import { hasRun, planFor, suggestedMinutes } from '../../lib/model'
import { durStr, fmt, paceStr, parsePace } from '../../lib/calc'
import { burst } from '../../lib/burst'
import { Icon, Title } from '../ui'
import { RunLogForm } from './RunForms'
import TypeChip from './TypeChip'
import { dropRunLog, putRunLog, zColor } from './shared'

/** Diferença do registro para o plano: "+0,5 km · 0:08/km mais rápido que o alvo". */
function diffLine(log, plan) {
  if (!hasRun(plan)) return null
  const out = []
  const dk = log.distance - +plan.distance
  out.push(Math.abs(dk) < 0.05 ? 'distância do plano' : `${dk > 0 ? '+' : '−'}${fmt(Math.abs(dk), 1)} km vs plano`)
  const tp = parsePace(plan.pace)
  if (tp && log.minutes && log.distance) {
    const d = log.minutes / log.distance - tp
    out.push(Math.abs(d) < 1 / 60 ? 'no pace alvo' : `${paceStr(Math.abs(d))}/km ${d < 0 ? 'mais rápido' : 'mais lento'} que o alvo`)
  }
  return out
}

/** "Hoje" da Corrida: só corrida (planejada / feita / extra / descanso), receita do GymToday. */
export default function RunToday() {
  const { data, update } = useStore()
  const [form, setForm] = useState(false)
  const btn = useRef(null)
  const date = today()
  const k = ymd(date)
  const log = data.logs[k]?.run
  const p = planFor(data, date)
  const plan = p.run
  const planned = hasRun(plan)

  const save = (f) => {
    // o botão ainda está na tela (o React só troca o cartão no próximo render)
    if (!log) burst(btn.current, 'var(--cyan)')
    update((d) => putRunLog(d, date, f))
    setForm(false)
  }
  const undo = () => update((d) => dropRunLog(d, date))
  const diff = log && diffLine(log, plan)
  const mon = mondayOf(date)
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(mon, i)
    return { i, d, plan: planFor(data, d).run, log: data.logs[ymd(d)]?.run }
  })
  const wDone = week.reduce((a, x) => a + (x.log?.distance || 0), 0)
  const wPlan = week.reduce((a, x) => a + (hasRun(x.plan) ? +x.plan.distance : 0), 0)

  return (
    <section className="h-sec rn-today">
      <Title>Hoje</Title>
      <p className="pf-sec-sub h-sub">{DAYS[dow(date)]}, {fmtDate(date)}{p.runBlock && <> · bloco <b>{p.runBlock.name}</b></>}</p>
      <article className={'h-card rn-hoje h-anim' + (log ? ' is-done' : '') + (!planned && !log ? ' is-rest' : '')}>
        {log ? (
          <div className="rn-hoje-main">
            <span className="rn-hoje-tag"><Icon name="check" size={13} stroke={2.6} /> {planned ? 'Corrida feita' : 'Corrida extra'}</span>
            <TypeChip type={log.type} />
            <h3><span className="rn-big">{fmt(log.distance, 2)}</span> km <span className="rn-h-sub">em {durStr(log.minutes)}</span></h3>
            <p className="tr-meta">
              <span>{paceStr(log.minutes / log.distance)}/km</span>
              <span className="dot"><b>~{fmt(log.kcal)} kcal</b></span>
              {log.avgHR && <span className="dot">FC {log.avgHR} bpm</span>}
            </p>
            {diff && <p className="rn-diff">{diff.map((x) => <span key={x}>{x}</span>)}</p>}
            <div className="tcard-row rn-hoje-btn">
              <button type="button" className="tbtn is-done rn-done" onClick={() => setForm(true)}><Icon name="edit" size={16} /> Editar registro</button>
              <button type="button" className="tbtn-undo" title="Desfazer corrida" aria-label="Desfazer corrida" onClick={undo}><Icon name="x" size={16} /></button>
            </div>
          </div>
        ) : planned ? (
          <div className="rn-hoje-main">
            <span className="rn-hoje-tag">Corrida do dia</span>
            <TypeChip type={plan.type} />
            <h3><span className="rn-big">{fmt(+plan.distance, 1)}</span> km</h3>
            <p className="tr-meta">
              {plan.pace ? <span>alvo <b>{plan.pace}/km</b></span> : <span>sem pace alvo</span>}
              <span className="dot">~{durStr(suggestedMinutes(plan))}</span>
            </p>
            {plan.notes && <p className="rn-struct">{plan.notes}</p>}
            <button type="button" ref={btn} className="tbtn rn-go rn-hoje-btn" onClick={() => setForm(true)}><Icon name="run" size={16} /> Registrar corrida</button>
          </div>
        ) : (
          <div className="tr-hoje-rest rn-hoje-rest">
            <span className="tr-moon" aria-hidden="true"><Icon name="moon" size={26} /></span>
            <div>
              <h3>{plan?.rest ? 'Descanso' : 'Sem corrida hoje'}</h3>
              <p className="tr-meta">Nada planejado. Correu mesmo assim?</p>
            </div>
            <button type="button" ref={btn} className="tbtn ghost rn-extra" onClick={() => setForm(true)}><Icon name="plus" size={16} /> Registrar corrida extra</button>
          </div>
        )}
        <aside className="rn-hoje-week" aria-label="Esta semana">
          <h4>Esta semana</h4>
          <p className="rn-hw-km"><b>{fmt(wDone, 1)}</b> de {fmt(wPlan, 1)} km</p>
          <ol className="rn-wstrip">
            {week.map(({ i, d, plan: pl, log: lg }) => {
              const st = lg ? 'done' : hasRun(pl) ? (d > date ? 'plan' : 'miss') : 'rest'
              const type = lg?.type || pl?.type
              const km = lg ? lg.distance : hasRun(pl) ? +pl.distance : 0
              return (
                <li key={i} className={'rn-ws ' + st + (i === dow(date) ? ' is-today' : '')} style={type ? { '--z': zColor(type) } : undefined}
                  aria-label={`${DAYS[i]}: ${st === 'rest' ? 'descanso' : `${fmt(km, 1)} km${st === 'done' ? ', feita' : st === 'miss' ? ', não registrada' : ', planejada'}`}`}>
                  <span>{DAYS_SHORT[i]}</span>
                  <i aria-hidden="true">{st === 'done' && <Icon name="check" size={10} stroke={3.2} />}</i>
                  <em>{km ? fmt(km, km % 1 ? 1 : 0) : '—'}</em>
                </li>
              )
            })}
          </ol>
        </aside>
      </article>
      {form && <RunLogForm date={date} plan={plan} existing={log} onSave={save} onClose={() => setForm(false)} onRemove={() => { undo(); setForm(false) }} />}
    </section>
  )
}
