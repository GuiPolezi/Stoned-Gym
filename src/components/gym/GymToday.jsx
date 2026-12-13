import { useState } from 'react'
import { useStore } from '../../store'
import { DAYS, fmtDate, today, ymd } from '../../lib/dates'
import { gymLogFrom, planFor } from '../../lib/model'
import { fmt } from '../../lib/calc'
import { MUSCLES } from '../../lib/muscles'
import { burst } from '../../lib/burst'
import { ExerciseThumb, VideoModal } from '../Exercise'
import { Icon, Title } from '../ui'
import { dayMinutes, dayMuscles, daySets, isTraining } from './shared'
import { plural } from '../plan/shared'

/** "Hoje" da Treinos: só musculação (receita do .tcard da Início), com os exercícios e o vídeo de cada um. */
export default function GymToday() {
  const { data, update } = useStore()
  const [video, setVideo] = useState(null)
  const date = today()
  const k = ymd(date)
  const log = data.logs[k]?.gym
  const p = planFor(data, date)
  const day = p.gym
  const planned = isTraining(day)
  const exs = day?.exercises || []
  const muscles = log?.muscles || dayMuscles(day)

  // mesma lógica do toggleGym do Today.jsx (snapshot do plano no momento em que marca)
  const toggle = (e) => {
    const el = e.currentTarget
    const was = !!log
    update((d) => {
      d.logs[k] = d.logs[k] || {}
      if (d.logs[k].gym) delete d.logs[k].gym
      else d.logs[k].gym = gymLogFrom(d, date, { at: new Date().toISOString() })
      if (!d.logs[k].gym && !d.logs[k].run) delete d.logs[k]
    })
    if (!was) burst(el, 'var(--lime)')
  }

  return (
    <section className="h-sec tr-today">
      <Title>Hoje</Title>
      <p className="pf-sec-sub h-sub">{DAYS[(date.getDay() + 6) % 7]}, {fmtDate(date)}{p.gymBlock && <> · bloco <b>{p.gymBlock.name}</b></>}</p>
      <article className={'h-card tr-hoje h-anim' + (log ? ' is-done' : '') + (!planned && !log ? ' is-rest' : '')}>
        {planned || log ? (
          <>
            <div className="tr-hoje-main">
              <span className="tr-hoje-tag">{log ? <><Icon name="check" size={13} stroke={2.6} /> Concluído</> : 'Treino do dia'}</span>
              <h3>{log?.title || day?.title || 'Treino do dia'}</h3>
              <p className="tr-meta">
                {log
                  ? <><span>{plural(log.totalSets, 'série', 'séries')}</span><span className="dot">{log.minutes} min</span><span className="dot"><b>~{fmt(log.kcal)} kcal</b></span></>
                  : <><span>{plural(exs.length, 'exercício', 'exercícios')}</span><span className="dot">{plural(daySets(day), 'série', 'séries')}</span><span className="dot">~{dayMinutes(day)} min</span></>}
              </p>
              {muscles.length > 0 && (
                <ul className="tr-mtags" aria-label="Músculos">
                  {muscles.map((m) => <li key={m}>{MUSCLES[m]?.label || m}</li>)}
                </ul>
              )}
              {log ? (
                <div className="tcard-row tr-hoje-btn">
                  <p className="tbtn is-done tr-done" role="status"><Icon name="check" size={16} /> Treino feito</p>
                  <button type="button" className="tbtn-undo" title="Desfazer treino" aria-label="Desfazer treino" onClick={toggle}><Icon name="x" size={16} /></button>
                </div>
              ) : (
                <button type="button" className="tbtn tr-go tr-hoje-btn" onClick={toggle}><Icon name="dumbbell" size={16} /> Marcar treino como feito</button>
              )}
            </div>
            {exs.length > 0 && (
              <ol className="tr-hoje-exs" aria-label="Exercícios de hoje">
                {exs.map((ex, i) => (
                  <li key={ex.id}>
                    <ExerciseThumb ex={ex} onClick={() => setVideo(ex)} />
                    <span className="tr-hoje-ex">
                      <b><em>{i + 1}</em>{ex.name}</b>
                      <span>{ex.sets} × {ex.reps}{ex.machine && <> · {ex.machine}</>}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </>
        ) : (
          <div className="tr-hoje-rest">
            <span className="tr-moon" aria-hidden="true"><Icon name="moon" size={26} /></span>
            <div>
              <h3>Descanso</h3>
              <p className="tr-meta">Recuperação também é treino. Os músculos crescem no intervalo.</p>
            </div>
          </div>
        )}
      </article>
      {video && <VideoModal ex={video} onClose={() => setVideo(null)} />}
    </section>
  )
}
