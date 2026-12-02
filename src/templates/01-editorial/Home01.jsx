import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../../store'
import Calendar from '../../components/Calendar'
import { DayActions, DayModal } from '../../components/DayPanel'
import { gymMonth, runMonth } from '../../components/Stats'
import { MONTHS, today, weekOfMonth } from '../../lib/dates'
import { blockFor, exercisesByMuscle, hasGym, muscleStatus, planFor, streak } from '../../lib/model'
import { MUSCLES, MUSCLE_KEYS } from '../../lib/muscles'
import { fmt, vo2Cooper, vo2Uth } from '../../lib/calc'
import { MODEL_URL } from '../shared/routes'
import { ScrollTrigger, SplitText, gsap, useMotion } from '../shared/motion'

const Body3D = lazy(() => import('../../components/Body3D'))

/** Lista em prosa: "a, b e c". */
const prose = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1])
/** Primeira letra maiúscula (a lista abre a frase). */
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

/** Manchete do dia a partir do plano: o treino de hoje, ou o descanso. */
function headline(data, t) {
  const { gym, run } = planFor(data, t)
  if (hasGym(gym)) return { pre: 'Hoje é dia de', em: (gym.title || 'treino').toLowerCase(), post: '.' }
  if (run && !run.rest && +run.distance > 0) return { pre: 'Hoje,', em: `${fmt(+run.distance, 1)} km`, post: ` de ${run.type.toLowerCase()}.` }
  return { pre: 'Hoje o corpo', em: 'descansa', post: '.' }
}

export default function Home01({ reduce }) {
  const { data } = useStore()
  const t = today()
  const [day, setDay] = useState(null)
  const [month, setMonth] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const [lit, setLit] = useState(null)
  const [bodyHover, setBodyHover] = useState(null)
  const status = useMemo(() => muscleStatus(data), [data])
  const exercises = useMemo(() => exercisesByMuscle(data, t), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const gm = useMemo(() => gymMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const rm = useMemo(() => runMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const p = data.profile
  const first = (p.name || '').split(' ')[0]
  const h = headline(data, t)
  const gb = blockFor(data.gym, t)
  const seq = streak(data)
  const rec = Object.entries(status).filter(([, s]) => s.level === 'recovering').sort((a, b) => b[1].left - a[1].left)
  const ready = MUSCLE_KEYS.length - rec.length // prontos = não estão em recuperação
  const vo2 = vo2Uth(p) ?? vo2Cooper(p) ?? rm.best?.v
  const ref = useRef(null)
  // o corpo entra depois da manchete: montar o 3D (download + BVH) trava a thread e engasgaria o texto
  const [showBody, setShowBody] = useState(reduce)
  useEffect(() => {
    if (showBody) return undefined
    const id = setTimeout(() => setShowBody(true), 1100)
    return () => clearTimeout(id)
  }, [showBody])

  // load: manchete por palavra (máscara) → lead → retrato; capítulos revelados uma vez no scroll
  useMotion(ref, ({ q, reduce: r }) => {
    if (r) return undefined
    const split = new SplitText(q('.t1-h1'), { type: 'words', mask: 'words' })
    const tl = gsap.timeline({ delay: 0.2 })
    tl.from(split.words, { yPercent: 110, duration: 0.9, ease: 't1-reveal', stagger: 0.08 })
      .from(q('.t1-lead, .t1-dateline'), { opacity: 0, y: 16, duration: 0.6, ease: 't1-reveal', stagger: 0.08 }, 0.4)
    q('.t1-chapter').forEach((ch) => {
      gsap.from(ch.querySelectorAll('[data-rise]'), {
        opacity: 0, y: 32, duration: 0.8, ease: 't1-reveal', stagger: 0.08,
        scrollTrigger: { trigger: ch, start: 'top 80%', once: true },
      })
    })
    ScrollTrigger.refresh()
    return () => split.revert()
  }, [])

  return (
    <article className="t1-page" ref={ref}>
      <header className="t1-hero">
        <div className="t1-hero-text">
          <p className="t1-dateline t1-label">
            Semana {weekOfMonth(t)} de {MONTHS[t.getMonth()].toLowerCase()} · bloco {gb?.name}
          </p>
          <h1 className="t1-h1">{h.pre} <em>{h.em}</em>{h.post}</h1>
          <p className="t1-lead">
            {first ? `${first}, você` : 'Você'} está há <b>{seq} {seq === 1 ? 'dia' : 'dias'}</b> sem furar o plano.{' '}
            {rec.length
              ? <>{cap(prose(rec.slice(0, 3).map(([k]) => MUSCLES[k].label.toLowerCase())))} ainda se {rec.length === 1 ? 'recupera' : 'recuperam'} do último treino.</>
              : <>Todos os grupos musculares estão prontos para treinar.</>}
          </p>
        </div>
        <figure className="t1-portrait">
          <div className="t1-frame">
            <Suspense fallback={<div className="body3d t1-body3d" style={{ height: '100%' }} />}>
              {showBody ? <Body3D persistMode={false}
                className="t1-body3d" height="100%" clearColor="#0e0c0a" modelUrl={MODEL_URL}
                status={status} exercises={exercises} sex={p.sex} autoRotate={false}
                still={reduce} highlight={lit} onHoverGroup={setBodyHover}
              /> : <div className="body3d t1-body3d" style={{ height: '100%' }} />}
            </Suspense>
          </div>
          <figcaption><span className="t1-label">Fig. 1</span> O corpo em {t.getDate()} de {MONTHS[t.getMonth()].toLowerCase()}. Em vermelho, o que ainda descansa.</figcaption>
        </figure>
      </header>

      <section className="t1-chapter" aria-labelledby="t1-c1">
        <p className="t1-num" data-rise aria-hidden="true">I</p>
        <h2 id="t1-c1" data-rise>O dia</h2>
        <div className="t1-ch-body" data-rise>
          <DayActions date={t} />
          <button type="button" className="t1-link" onClick={() => setDay(t)}>Abrir o dia completo</button>
        </div>
      </section>

      <section className="t1-chapter" aria-labelledby="t1-c2">
        <p className="t1-num" data-rise aria-hidden="true">II</p>
        <h2 id="t1-c2" data-rise>O corpo</h2>
        <div className="t1-ch-body">
          <p className="t1-deck" data-rise>
            {ready} de {MUSCLE_KEYS.length} grupos estão prontos. {rec.length ? 'Os outros pedem descanso:' : 'Nenhum pede descanso agora.'}
          </p>
          {rec.length > 0 && (
            <ol className="t1-rec" onPointerLeave={() => setLit(null)}>
              {rec.map(([k, s]) => (
                <li key={k} data-rise>
                  <button
                    type="button" className={bodyHover === k || lit === k ? 'is-lit' : ''}
                    onPointerEnter={() => setLit(k)} onFocus={() => setLit(k)} onBlur={() => setLit(null)}
                    aria-label={`${MUSCLES[k].label}: mais cerca de ${Math.max(1, s.left)} horas de descanso`}
                  >
                    <span className="t1-rec-name">{MUSCLES[k].label}</span>
                    <span className="t1-rec-rule" aria-hidden="true" />
                    <span className="t1-rec-h">mais {Math.max(1, s.left)} h</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <section className="t1-chapter" aria-labelledby="t1-c3">
        <p className="t1-num" data-rise aria-hidden="true">III</p>
        <h2 id="t1-c3" data-rise>O mês em números</h2>
        <div className="t1-ch-body t1-figures">
          <blockquote className="t1-pull" data-rise>
            <b>{seq}</b>
            <span>{seq === 1 ? 'dia seguido' : 'dias seguidos'} cumprindo o plano</span>
          </blockquote>
          <dl className="t1-stats" data-rise>
            <div><dt>Treinos</dt><dd>{gm.count}<small> de {gm.planned}</small></dd></div>
            <div><dt>Corrida</dt><dd className="t1-run">{fmt(rm.km, 1)}<small>{rm.plannedKm >= 0.5 ? ` de ${fmt(rm.plannedKm, 0)}` : ''} km</small></dd></div>
            <div><dt>Calorias estimadas</dt><dd>{fmt(gm.kcal + rm.kcal)}<small> kcal</small></dd></div>
            <div><dt>VO₂máx estimado</dt><dd>{vo2 ? fmt(vo2, 1) : '—'}<small> ml/kg/min</small></dd></div>
          </dl>
        </div>
      </section>

      <section className="t1-chapter" aria-labelledby="t1-c4">
        <p className="t1-num" data-rise aria-hidden="true">IV</p>
        <h2 id="t1-c4" data-rise>O calendário</h2>
        <div className="t1-ch-body" data-rise>
          <Calendar data={data} onDay={setDay} month={month} onMonth={setMonth} />
        </div>
      </section>
      <DayModal date={day} onClose={() => setDay(null)} />
    </article>
  )
}
