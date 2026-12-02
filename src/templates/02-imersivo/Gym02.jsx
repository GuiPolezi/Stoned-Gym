import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../../store'
import { VideoModal } from '../../components/Exercise'
import { DAYS, addDays, mondayOf, today, ymd } from '../../lib/dates'
import { blockFor, hasGym, hasRun, planFor } from '../../lib/model'
import { MUSCLES } from '../../lib/muscles'
import { fmt } from '../../lib/calc'
import { ScrollTrigger } from '../shared/motion'
import Legacy from '../shared/Legacy'

/*
 * Estação 02 — Treinos: a semana vira um trilho. O scroll leva a câmera num arco em volta do
 * corpo (ScrollTrigger só como fonte de progresso) e cada dia, ao chegar ao meio da tela, acende
 * os músculos do treino em ouro e apaga o resto. "Editar a rotina" abre o planejador atual.
 */

export default function Gym02({ world, onEdit }) {
  const { data } = useStore()
  const t = today()
  const mon = mondayOf(t)
  const tk = ymd(t)
  const gb = blockFor(data.gym, t)
  const [active, setActive] = useState(-1)
  const [edit, setEdit] = useState(false)
  const [video, setVideo] = useState(null)
  const rail = useRef(null)

  const days = useMemo(() => DAYS.map((name, i) => {
    const d = addDays(mon, i), k = ymd(d), p = planFor(data, d), lg = data.logs[k]
    const gym = hasGym(p.gym) ? p.gym : null
    const muscles = gym ? [...new Set(gym.exercises.flatMap((e) => e.muscles || []))] : []
    return { name, d, k, gym, run: hasRun(p.run) ? p.run : null, muscles, done: !!lg?.gym, today: k === tk }
  }), [data]) // eslint-disable-line react-hooks/exhaustive-deps

  // trilho: progresso do scroll → câmera; dia no meio da tela → músculos acesos
  useEffect(() => {
    if (!rail.current || edit) return undefined
    const st = ScrollTrigger.create({
      trigger: rail.current, start: 'top top', end: 'bottom bottom',
      onUpdate: (self) => world?.setRail(self.progress),
    })
    const per = [...rail.current.querySelectorAll('[data-day]')].map((el, i) => ScrollTrigger.create({
      trigger: el, start: 'top 55%', end: 'bottom 55%',
      onToggle: (self) => { if (self.isActive) setActive(i) },
    }))
    world?.setRail(st.progress)
    return () => { st.kill(); per.forEach((p) => p.kill()) }
  }, [world, edit])

  // avisa o T02 (véu e estação das telas atuais); sair de Treinos fecha o editor
  useEffect(() => {
    onEdit?.(edit)
    return () => onEdit?.(false)
  }, [edit, onEdit])

  const focus = active >= 0 ? days[active]?.muscles.join(',') : ''
  useEffect(() => {
    if (!world) return undefined
    world.setFocus(focus ? focus.split(',') : null)
    return () => world.setFocus(null)
  }, [world, focus])

  if (edit) {
    return (
      <div className="t2-legacy">
        <button type="button" className="t2-btn t2-btn-ghost t2-back" onClick={() => setEdit(false)}>Voltar ao trilho</button>
        <Legacy screen="gym" go={() => setEdit(false)} />
      </div>
    )
  }

  return (
    <div className="t2-page t2-gym">
      <section className="t2-hud-l t2-rail-intro" aria-labelledby="t2-gym-h">
        <p className="t2-kicker">Estação 02 · Treinos{gb?.name ? ` · bloco ${gb.name.toLowerCase()}` : ''}</p>
        <h1 id="t2-gym-h" className="t2-h1">Sete dias em volta do corpo.</h1>
        <p className="t2-lead">Role a página: a câmera dá a volta e cada dia acende os músculos que treina.</p>
        <div className="t2-actions">
          <button type="button" className="t2-btn t2-btn-ghost" onClick={() => { setActive(-1); setEdit(true) }}>Editar a rotina</button>
        </div>
      </section>

      <ol className="t2-rail" ref={rail} aria-label="Dias desta semana">
        {days.map((x, i) => (
          <li key={x.k} data-day={i} className={'t2-day' + (i === active ? ' is-active' : '') + (x.today ? ' is-today' : '')}>
            <div className="t2-day-card">
              <p className="t2-kicker">
                {String(i + 1).padStart(2, '0')} / 07 · {x.d.getDate()}/{x.d.getMonth() + 1}{x.today ? ' · hoje' : ''}{x.done ? ' · feito' : ''}
              </p>
              <h2 className="t2-h2">{x.name}</h2>
              {x.gym ? (
                <>
                  <p className="t2-lead">{x.gym.title}</p>
                  <p className="t2-mono t2-gold">{x.muscles.map((m) => MUSCLES[m]?.label).filter(Boolean).join(' · ')}</p>
                  <ol className="t2-ex">
                    {x.gym.exercises.map((e) => (
                      <li key={e.id}>
                        <span className="t2-ex-name">{e.name}</span>
                        <span className="t2-mono">{e.sets || 3} × {e.reps || '—'}{e.machine ? ` · ${e.machine}` : ''}</span>
                        {e.video && <button type="button" className="t2-link" onClick={() => setVideo(e)} aria-label={`Ver o vídeo de ${e.name}`}>Vídeo</button>}
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <p className="t2-lead t2-dim">{x.run ? 'Sem musculação.' : 'Descanso.'}</p>
              )}
              {x.run && <p className="t2-mono t2-aqua">Corrida: {fmt(+x.run.distance, 1)} km · {x.run.type}</p>}
            </div>
          </li>
        ))}
      </ol>
      {video && <VideoModal ex={video} onClose={() => setVideo(null)} />}
    </div>
  )
}
