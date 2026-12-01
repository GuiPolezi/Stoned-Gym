import { useState } from 'react'
import gsap from 'gsap'
import { useStore } from '../store'
import { DAYS, fmtDate, dow, ymd, today } from '../lib/dates'
import { gymLogFrom, hasGym, hasRun, planFor, runLogFrom, suggestedMinutes } from '../lib/model'
import { RUN_TYPES, durStr, fmt, paceStr, parseDuration } from '../lib/calc'
import { ExerciseThumb, VideoModal } from './Exercise'
import { Field, Icon, Modal } from './ui'

function burst(el, color) {
  if (!el) return
  const r = el.getBoundingClientRect()
  for (let i = 0; i < 18; i++) {
    const p = document.createElement('i')
    p.className = 'spark'
    p.style.background = color
    p.style.left = r.left + r.width / 2 + 'px'
    p.style.top = r.top + r.height / 2 + 'px'
    document.body.appendChild(p)
    const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 70
    gsap.to(p, { x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: 0.3, duration: 0.8 + Math.random() * 0.4, ease: 'expo.out', onComplete: () => p.remove() })
  }
}

export function RunDoneForm({ date, plan, existing, onSave, onClose }) {
  const [f, setF] = useState(() => ({
    type: existing?.type || plan?.type || 'Base / Leve',
    distance: existing?.distance ?? plan?.distance ?? 5,
    time: existing ? durStr(existing.minutes) : String(suggestedMinutes(plan) || 30),
    avgHR: existing?.avgHR || '',
  }))
  const minutes = parseDuration(f.time)
  const pace = minutes && f.distance ? minutes / f.distance : null
  return (
    <Modal open onClose={onClose} title={`Corrida · ${fmtDate(date)}`}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); if (minutes && f.distance > 0) onSave({ ...f, minutes }) }}>
        <Field label="Tipo"><select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{RUN_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Distância (km)"><input type="number" step="0.01" min="0.1" value={f.distance} onChange={(e) => setF({ ...f, distance: +e.target.value })} /></Field>
        <Field label="Tempo" hint="minutos ou h:mm:ss / mm:ss"><input value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        <Field label="FC média (opcional)"><input type="number" value={f.avgHR} onChange={(e) => setF({ ...f, avgHR: e.target.value })} placeholder="bpm" /></Field>
        <div className="calc-line" style={{ gridColumn: 'span 2' }}>Pace médio: <b>{paceStr(pace)} /km</b></div>
        <div className="form-actions" style={{ gridColumn: 'span 2' }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn cyan">Salvar corrida</button>
        </div>
      </form>
    </Modal>
  )
}

/** Cartões "treino do dia" + "corrida do dia" com ação de concluir. */
export function DayActions({ date, compact }) {
  const { data, update } = useStore()
  const [runForm, setRunForm] = useState(false)
  const [video, setVideo] = useState(null)
  const k = ymd(date)
  const log = data.logs[k] || {}
  const p = planFor(data, date)
  const future = date > today()

  const toggleGym = (e) => {
    const el = e.currentTarget
    update((d) => {
      d.logs[k] = d.logs[k] || {}
      if (d.logs[k].gym) delete d.logs[k].gym
      else d.logs[k].gym = gymLogFrom(d, date, ymd(date) === ymd(new Date()) ? { at: new Date().toISOString() } : {})
      if (!d.logs[k].gym && !d.logs[k].run) delete d.logs[k]
    })
    if (!log.gym) burst(el, 'var(--lime)')
  }
  const saveRun = (f) => {
    update((d) => {
      d.logs[k] = d.logs[k] || {}
      d.logs[k].run = runLogFrom(d, date, f)
      if (ymd(date) === ymd(new Date())) d.logs[k].run.at = new Date().toISOString()
    })
    setRunForm(false)
    burst(document.querySelector(`[data-run-btn="${k}"]`), 'var(--cyan)')
  }
  const undoRun = () => update((d) => { delete d.logs[k].run; if (!d.logs[k].gym) delete d.logs[k] })

  const gymPlanned = hasGym(p.gym)
  const runPlanned = hasRun(p.run)

  return (
    <div className={'day-actions' + (compact ? ' compact' : '')}>
      <div className={'day-card gym' + (log.gym ? ' done' : '')}>
        <div className="day-card-head">
          <span className="tag" style={{ '--c': p.gymBlock?.color }}>{p.gymBlock?.name}</span>
          <span className="muted small">{DAYS[dow(date)]}</span>
        </div>
        {gymPlanned || log.gym ? (
          <>
            <h4>{log.gym?.title || p.gym?.title}</h4>
            {!compact && (
              <ul className="mini-ex">
                {(p.gym?.exercises || []).map((ex) => (
                  <li key={ex.id}>
                    <ExerciseThumb ex={ex} onClick={() => setVideo(ex)} />
                    <div><b>{ex.name}</b><span>{ex.sets} × {ex.reps}{ex.machine ? ` · ${ex.machine}` : ''}</span></div>
                  </li>
                ))}
              </ul>
            )}
            {compact && <p className="muted small">{p.gym?.exercises.length} exercícios · {p.gym?.exercises.reduce((a, e) => a + (+e.sets || 0), 0)} séries</p>}
            <button className={'btn ' + (log.gym ? 'done-btn' : 'primary')} onClick={toggleGym} disabled={future && !log.gym}>
              <Icon name={log.gym ? 'check' : 'dumbbell'} /> {log.gym ? `Feito · ~${log.gym.kcal} kcal` : future ? 'Ainda não chegou' : 'Marcar treino como feito'}
            </button>
          </>
        ) : (
          <div className="rest-box"><Icon name="moon" size={22} /><div><b>Descanso</b><span>Recuperação também é treino.</span></div></div>
        )}
      </div>

      <div className={'day-card run' + (log.run ? ' done' : '')}>
        <div className="day-card-head">
          <span className="tag" style={{ '--c': p.runBlock?.color }}>{p.runBlock?.name}</span>
          <span className="muted small">Corrida</span>
        </div>
        {runPlanned || log.run ? (
          <>
            <h4>{log.run?.type || p.run.type}</h4>
            <p className="run-line">
              {log.run ? <><b>{fmt(log.run.distance, 2)} km</b> em {durStr(log.run.minutes)} · {paceStr(log.run.minutes / log.run.distance)}/km</> : <><b>{fmt(+p.run.distance, 1)} km</b>{p.run.pace && ` · alvo ${p.run.pace}/km`}</>}
            </p>
            {!compact && p.run?.notes && !log.run && <p className="muted small">{p.run.notes}</p>}
            {log.run ? (
              <div className="row gap">
                <button className="btn done-btn cyan-done" onClick={() => setRunForm(true)}><Icon name="check" /> Feita · ~{log.run.kcal} kcal</button>
                <button className="icon-btn" title="Desfazer" onClick={undoRun}><Icon name="x" /></button>
              </div>
            ) : (
              <button data-run-btn={k} className="btn cyan" onClick={() => setRunForm(true)} disabled={future}><Icon name="run" /> {future ? 'Ainda não chegou' : 'Marcar corrida como feita'}</button>
            )}
          </>
        ) : (
          <div className="rest-box">
            <Icon name="moon" size={22} />
            <div><b>Sem corrida</b><span>{future ? 'Nada planejado.' : <button className="linkish" data-run-btn={k} onClick={() => setRunForm(true)}>Registrar corrida extra</button>}</span></div>
          </div>
        )}
      </div>
      {runForm && <RunDoneForm date={date} plan={p.run} existing={log.run} onSave={saveRun} onClose={() => setRunForm(false)} />}
      {video && <VideoModal ex={video} onClose={() => setVideo(null)} />}
    </div>
  )
}

export function DayModal({ date, onClose }) {
  if (!date) return null
  return (
    <Modal open onClose={onClose} title={`${DAYS[dow(date)]}, ${fmtDate(date)}`} wide>
      <DayActions date={date} />
    </Modal>
  )
}
