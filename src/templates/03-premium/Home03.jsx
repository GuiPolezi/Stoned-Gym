import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../../store'
import { DayModal, RunDoneForm } from '../../components/DayPanel'
import { VideoModal } from '../../components/Exercise'
import { gymMonth, runMonth } from '../../components/Stats'
import { DAYS, MONTHS, addDays, dow, mondayOf, today, weekOfMonth, ymd } from '../../lib/dates'
import { blockFor, exercisesByMuscle, gymLogFrom, hasGym, hasRun, muscleStatus, planFor, runLogFrom, streak } from '../../lib/model'
import { MUSCLES, MUSCLE_KEYS } from '../../lib/muscles'
import { durStr, fmt } from '../../lib/calc'
import { gsap, useMotion } from '../shared/motion'
import BodySheet from './BodySheet'

/*
 * Início do T03: o dia escrito como uma frase. "Concluir treino" desenha um tique e a segunda
 * linha passa para o passado. Abaixo, em coluna única e sem caixas: os exercícios, o corpo em
 * lista tipográfica (o 3D abre sob demanda numa folha), o mês em números e a semana.
 */

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const prose = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1])
/** "Perna — quadríceps & posterior" → "perna: quadríceps e posterior" */
const titleProse = (g) => (g?.title || 'treino').toLowerCase().replace(/\s*&\s*/g, ' e ').replace(/\s+[—–-]\s+/g, ': ')

function sentence(data, t, log) {
  const { gym, run } = planFor(data, t)
  const day = DAYS[dow(t)]
  if (hasGym(gym)) {
    const n = gym.exercises.length
    const sets = gym.exercises.reduce((a, e) => a + (+e.sets || 3), 0)
    return {
      kind: 'gym', l1: `${day}, ${titleProse(gym)}.`,
      now: `${n} ${n === 1 ? 'exercício' : 'exercícios'}, ${sets} séries.`,
      past: log?.gym ? `Feito, ~${fmt(log.gym.kcal)} kcal.` : null,
    }
  }
  if (hasRun(run)) {
    return {
      kind: 'run', l1: `${day}, corrida.`,
      now: `${fmt(+run.distance, 1)} km de ${run.type.toLowerCase()}.`,
      past: log?.run ? `Feita, ${fmt(log.run.distance, 1)} km em ${durStr(log.run.minutes)}.` : null,
    }
  }
  return { kind: 'rest', l1: `${day}, descanso.`, now: 'Nada no plano para hoje.', past: null }
}

function nextGym(data, t) {
  for (let i = 1; i <= 7; i++) {
    const d = addDays(t, i)
    const g = planFor(data, d).gym
    if (hasGym(g)) return { d, g }
  }
  return null
}

function weekRows(data, t) {
  const mon = mondayOf(t)
  const tk = ymd(t)
  return DAYS.map((name, i) => {
    const d = addDays(mon, i)
    const k = ymd(d)
    const p = planFor(data, d)
    const lg = data.logs[k]
    const needGym = hasGym(p.gym), needRun = hasRun(p.run)
    const what = cap([needGym && p.gym.title, needRun && `corrida de ${fmt(+p.run.distance, 1)} km`].filter(Boolean).join(' · ')) || 'Descanso'
    const need = +needGym + +needRun
    const got = +(needGym && !!lg?.gym) + +(needRun && !!lg?.run)
    let state = ''
    if (need === 0) state = lg?.gym || lg?.run ? 'extra' : ''
    else if (got === need) state = 'feito'
    else if (got > 0) state = 'em parte'
    else if (k === tk) state = 'hoje'
    else if (k < tk) state = 'não feito'
    return { name, d, k, what, state, today: k === tk }
  })
}

export default function Home03({ go, reduce }) {
  const { data, update } = useStore()
  const t = today()
  const k = ymd(t)
  const log = data.logs[k]
  const plan = planFor(data, t)
  const s = sentence(data, t, log)
  const done = !!s.past
  const gb = blockFor(data.gym, t)
  const seq = streak(data)
  const [day, setDay] = useState(null)
  const [video, setVideo] = useState(null)
  const [runForm, setRunForm] = useState(false)
  const [body, setBody] = useState(false)
  const status = useMemo(() => muscleStatus(data), [data])
  const exercises = useMemo(() => exercisesByMuscle(data, t), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const gm = useMemo(() => gymMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const rm = useMemo(() => runMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const rec = Object.entries(status).filter(([, x]) => x.level === 'recovering').sort((a, b) => b[1].left - a[1].left)
  const trained = Object.entries(status).filter(([, x]) => x.level === 'week').map(([m]) => MUSCLES[m].label.toLowerCase())
  const next = s.kind === 'gym' ? null : nextGym(data, t)
  const rows = weekRows(data, t)
  const ref = useRef(null)
  const btnRef = useRef(null)

  // entrada do herói, uma vez: linhas sobem da máscara (700 ms, 80 ms entre elas), o resto 12 px depois
  useMotion(ref, ({ q, reduce: r }) => {
    if (r) return undefined
    gsap.timeline({ delay: 0.1 })
      .from(q('.t3-hero .t3-line-in'), { yPercent: 110, duration: 0.7, ease: 't3-enter', stagger: 0.08 })
      .from(q('[data-enter-item]'), { opacity: 0, y: 12, duration: 0.52, ease: 't3-enter', stagger: 0.06 }, 0.35)
    return undefined
  }, [])

  // concluir/desfazer: a segunda linha troca de tempo verbal e o tique se desenha
  const prevDone = useRef(done)
  useLayoutEffect(() => {
    if (prevDone.current === done) return undefined
    prevDone.current = done
    if (reduce || !ref.current) return undefined
    const q = gsap.utils.selector(ref.current)
    const tl = gsap.timeline()
    tl.fromTo(q('.t3-l2 .t3-line-in'), { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.32, ease: 't3-enter' })
    if (done) tl.fromTo(q('.t3-tick path'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.42, ease: 't3-ui' }, 0.05)
    return () => tl.progress(1).kill()
  }, [done, reduce])

  const toggleGym = () => update((d) => {
    d.logs[k] = d.logs[k] || {}
    if (d.logs[k].gym) delete d.logs[k].gym
    else d.logs[k].gym = gymLogFrom(d, t, { at: new Date().toISOString() })
    if (!d.logs[k].gym && !d.logs[k].run) delete d.logs[k]
  })
  const saveRun = (f) => {
    update((d) => {
      d.logs[k] = d.logs[k] || {}
      d.logs[k].run = { ...runLogFrom(d, t, f), at: new Date().toISOString() }
    })
    setRunForm(false)
  }
  const undoRun = () => update((d) => { delete d.logs[k].run; if (!d.logs[k].gym) delete d.logs[k] })

  return (
    <article className="t3-page" ref={ref}>
      <section className="t3-hero" aria-labelledby="t3-h1">
        <p className="t3-kicker" data-enter-item>
          {gb?.name ? `Bloco ${gb.name.toLowerCase()}, semana` : 'Semana'} {weekOfMonth(t)} de {MONTHS[t.getMonth()].toLowerCase()}
        </p>
        <h1 id="t3-h1" className="t3-h1">
          <span className="t3-line"><span className="t3-line-in">{s.l1}</span></span>
          <span className={'t3-line t3-l2' + (done ? ' is-done' : '')} key={done ? 'past' : 'now'}>
            <span className="t3-line-in">
              {done && (
                <svg className="t3-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l4.8 4.8L19.5 7" pathLength="1" /></svg>
              )}
              {s.past || s.now}
            </span>
          </span>
        </h1>
        <p className="t3-lead" data-enter-item>
          {seq} {seq === 1 ? 'dia seguido' : 'dias seguidos'} cumprindo o plano.
          {rec.length > 0 && <> {cap(prose(rec.slice(0, 3).map(([m]) => MUSCLES[m].label.toLowerCase())))} ainda {rec.length === 1 ? 'descansa' : 'descansam'}.</>}
        </p>
        <div className="t3-actions" data-enter-item aria-live="polite">
          {s.kind === 'gym' && (done
            ? <button type="button" className="t3-btn t3-btn-2" onClick={toggleGym} ref={btnRef}>Desfazer o treino</button>
            : <button type="button" className="t3-btn t3-btn-1" onClick={toggleGym} ref={btnRef}>Concluir o treino</button>)}
          {s.kind === 'run' && (done
            ? <button type="button" className="t3-btn t3-btn-2" onClick={undoRun}>Desfazer a corrida</button>
            : <button type="button" className="t3-btn t3-btn-1" onClick={() => setRunForm(true)}>Registrar a corrida</button>)}
          {s.kind === 'gym' && hasRun(plan.run) && (log?.run
            ? <span className="t3-aside">Corrida feita: {fmt(log.run.distance, 1)} km · <button type="button" className="t3-link" onClick={undoRun} aria-label="Desfazer a corrida">Desfazer</button></span>
            : <button type="button" className="t3-btn t3-btn-2" onClick={() => setRunForm(true)}>Registrar a corrida</button>)}
          <button type="button" className="t3-link" onClick={() => setDay(t)}>Abrir o dia completo</button>
        </div>
      </section>

      <section className="t3-sec" aria-labelledby="t3-ex">
        {s.kind === 'gym' ? (
          <>
            <h2 id="t3-ex">Os exercícios de hoje</h2>
            <ol className="t3-ex">
              {plan.gym.exercises.map((e, i) => (
                <li key={e.id}>
                  <span className="t3-num">{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <p className="t3-ex-name">{e.name}</p>
                    <p className="t3-meta">{e.sets || 3} × {e.reps || '—'}{e.machine ? ` · ${e.machine}` : ''}</p>
                  </div>
                  {e.video && <button type="button" className="t3-link" onClick={() => setVideo(e)} aria-label={`Ver o vídeo de ${e.name}`}>Ver vídeo</button>}
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            <h2 id="t3-ex">O próximo treino</h2>
            <p className="t3-p">
              {next ? <>{DAYS[dow(next.d)]}, {titleProse(next.g)}: {next.g.exercises.length} exercícios.</> : 'Nenhum treino de musculação nos próximos 7 dias.'}
            </p>
            <button type="button" className="t3-link" onClick={() => go('gym')}>Ver a rotina de treinos</button>
          </>
        )}
      </section>

      <section className="t3-sec" aria-labelledby="t3-body">
        <h2 id="t3-body">Como o corpo está</h2>
        <p className="t3-p">
          {MUSCLE_KEYS.length - rec.length} de {MUSCLE_KEYS.length} grupos prontos para treinar.
          {trained.length > 0 && <> Treinados nesta semana e já recuperados: {prose(trained)}.</>}
        </p>
        {rec.length > 0 && (
          <ul className="t3-rec" aria-label="Em recuperação">
            {rec.map(([m, x]) => (
              <li key={m}>
                <span className="t3-dot" aria-hidden="true" />
                <span>{MUSCLES[m].label}</span>
                <span className="t3-lead-dots" aria-hidden="true" />
                <span className="t3-num">mais {Math.max(1, x.left)} h</span>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="t3-btn t3-btn-2" onClick={() => setBody(true)} aria-haspopup="dialog">Ver o corpo em 3D</button>
      </section>

      <section className="t3-sec" aria-labelledby="t3-month">
        <h2 id="t3-month">{MONTHS[t.getMonth()]} até agora</h2>
        <dl className="t3-figs">
          <div><dt>Treinos</dt><dd>{gm.count}<small>{gm.planned > 0 ? ` de ${gm.planned}` : ' · sem plano'}</small></dd></div>
          <div><dt>Corrida</dt><dd>{fmt(rm.km, 1)}<small> km</small></dd></div>
          <div><dt>Calorias estimadas</dt><dd>{fmt(gm.kcal + rm.kcal)}<small> kcal</small></dd></div>
          <div><dt>Sequência</dt><dd>{seq}<small> {seq === 1 ? 'dia' : 'dias'}</small></dd></div>
        </dl>
      </section>

      <section className="t3-sec" aria-labelledby="t3-week">
        <h2 id="t3-week">Esta semana</h2>
        <ol className="t3-week">
          {rows.map((r) => (
            <li key={r.k}>
              <button type="button" onClick={() => setDay(r.d)} aria-current={r.today ? 'date' : undefined}>
                <span className="t3-wd">{r.name}</span>
                <span className="t3-what">{r.what}</span>
                <span className={'t3-state is-' + (r.state || 'none').replace(/\s/g, '-')}>{r.state}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <DayModal date={day} onClose={() => setDay(null)} />
      {video && <VideoModal ex={video} onClose={() => setVideo(null)} />}
      {runForm && <RunDoneForm date={t} plan={plan.run} existing={log?.run} onSave={saveRun} onClose={() => setRunForm(false)} />}
      {body && (
        <BodySheet
          onClose={() => setBody(false)} status={status} exercises={exercises} sex={data.profile.sex}
          reduce={reduce} onPlan={() => { setBody(false); go('gym') }}
        />
      )}
    </article>
  )
}
