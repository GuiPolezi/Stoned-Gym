import { useState } from 'react'
import { useStore } from '../../store'
import { today, ymd } from '../../lib/dates'
import { gymLogFrom, hasGym, hasRun, planFor, runLogFrom } from '../../lib/model'
import { durStr, fmt, paceStr } from '../../lib/calc'
import { RunLogForm } from '../run/RunForms'
import { burst } from '../../lib/burst'
import { Icon } from '../ui'

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

/** Treino e corrida de hoje na Início: concluir/desfazer e "Ver Detalhes" (popup do dia só com aquela área). */
export default function Today({ onDetails }) {
  const { data, update } = useStore()
  const [runForm, setRunForm] = useState(false)
  const date = today()
  const k = ymd(date)
  const log = data.logs[k] || {}
  const p = planFor(data, date)
  const gymPlanned = hasGym(p.gym)
  const runPlanned = hasRun(p.run)

  const toggleGym = (e) => {
    const el = e.currentTarget
    update((d) => {
      d.logs[k] = d.logs[k] || {}
      if (d.logs[k].gym) delete d.logs[k].gym
      else d.logs[k].gym = gymLogFrom(d, date, { at: new Date().toISOString() })
      if (!d.logs[k].gym && !d.logs[k].run) delete d.logs[k]
    })
    if (!log.gym) burst(el, 'var(--lime)')
  }
  const saveRun = (f) => {
    update((d) => {
      d.logs[k] = d.logs[k] || {}
      d.logs[k].run = { ...runLogFrom(d, date, f), at: new Date().toISOString() }
    })
    setRunForm(false)
    burst(document.querySelector('[data-today-run]'), 'var(--cyan)')
  }
  const undoRun = () => update((d) => { delete d.logs[k].run; if (!d.logs[k].gym) delete d.logs[k] })

  const exercises = p.gym?.exercises || []
  const sets = exercises.reduce((a, e) => a + (+e.sets || 0), 0)

  return (
    <div className="today">
      <article className={'tcard h-anim' + (log.gym ? ' done' : '')}>
        {gymPlanned || log.gym ? (
          <>
            <h3>{log.gym?.title || p.gym?.title || 'Treino do dia'}</h3>
            <p className="tcard-meta">
              {log.gym ? <>Concluído <i /> ~{fmt(log.gym.kcal)} kcal <i /> {plural(log.gym.totalSets, 'Série', 'Séries')}</>
                : <>{plural(exercises.length, 'Exercício', 'Exercícios')} <i /> {plural(sets, 'Série', 'Séries')}</>}
            </p>
            <button type="button" className={'tbtn gym' + (log.gym ? ' is-done' : '')} onClick={toggleGym} aria-pressed={!!log.gym}>
              <Icon name={log.gym ? 'check' : 'dumbbell'} size={16} />
              {log.gym ? 'Treino feito · desfazer' : 'Marcar treino como feito'}
            </button>
          </>
        ) : (
          <>
            <h3>Descanso</h3>
            <p className="tcard-meta">Recuperação também é treino.</p>
          </>
        )}
      </article>
      <p className="tcard-link h-anim"><span>Treino</span><button type="button" onClick={() => onDetails('gym')}>Ver Detalhes</button></p>

      <article className={'tcard run h-anim' + (log.run ? ' done' : '')}>
        {runPlanned || log.run ? (
          <>
            <h3>{log.run?.type || p.run.type}</h3>
            <p className="tcard-meta">
              {log.run ? <><b>{fmt(log.run.distance, 2)} km</b> <i /> {durStr(log.run.minutes)} <i /> {paceStr(log.run.minutes / log.run.distance)}/km</>
                : <><b>{fmt(+p.run.distance, 1)} km</b>{p.run.pace && <> <i /> alvo {p.run.pace}/km</>}</>}
            </p>
            {log.run ? (
              <div className="tcard-row">
                <button type="button" className="tbtn run is-done" onClick={() => setRunForm(true)}><Icon name="check" size={16} /> Corrida feita · ~{fmt(log.run.kcal)} kcal</button>
                <button type="button" className="tbtn-undo" title="Desfazer corrida" aria-label="Desfazer corrida" onClick={undoRun}><Icon name="x" size={16} /></button>
              </div>
            ) : (
              <button type="button" data-today-run className="tbtn run" onClick={() => setRunForm(true)}><Icon name="run" size={16} /> Marcar corrida como feita</button>
            )}
          </>
        ) : (
          <>
            <h3>Sem corrida hoje</h3>
            <p className="tcard-meta">Nada planejado. Correu mesmo assim?</p>
            <button type="button" data-today-run className="tbtn run ghost" onClick={() => setRunForm(true)}><Icon name="run" size={16} /> Registrar corrida extra</button>
          </>
        )}
      </article>
      <p className="tcard-link h-anim"><span>Corrida</span><button type="button" onClick={() => onDetails('run')}>Ver Detalhes</button></p>

      {runForm && <RunLogForm date={date} plan={p.run} existing={log.run} onSave={saveRun} onClose={() => setRunForm(false)} onRemove={() => { undoRun(); setRunForm(false) }} />}
    </div>
  )
}
