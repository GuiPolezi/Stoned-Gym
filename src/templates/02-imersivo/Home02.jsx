import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../../store'
import { DayModal, RunDoneForm } from '../../components/DayPanel'
import { gymMonth, runMonth } from '../../components/Stats'
import { DAYS, DAYS_SHORT, MONTHS, dow, today, weekOfMonth, ymd } from '../../lib/dates'
import { blockFor, exercisesByMuscle, hasGym, hasRun, planFor, runLogFrom, streak } from '../../lib/model'
import { MUSCLES } from '../../lib/muscles'
import { durStr, fmt } from '../../lib/calc'
import { gsap, useMotion } from '../shared/motion'

/*
 * Estação 01 — Hoje. O HUD fica à esquerda; o corpo flutua à direita com rótulos ancorados
 * nos músculos em recuperação (botões HTML que a cena reposiciona a cada quadro). A mesma lista
 * existe no HUD como texto: sem WebGL (poster), os rótulos viram só essa lista.
 */

const HOT_MAX = 4
const TAG_GAP = 28

function MuscleCard({ k, st, list, onClose }) {
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus({ preventScroll: true }) }, [k])
  return (
    <section className="t2-card" aria-labelledby="t2-card-h" tabIndex={-1} ref={ref} onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}>
      <div className="t2-card-head">
        <h2 id="t2-card-h">{MUSCLES[k].label}</h2>
        <button type="button" className="t2-x" onClick={onClose} aria-label="Fechar o músculo">×</button>
      </div>
      <p className={'t2-mono ' + (st?.level === 'recovering' ? 't2-hot' : st?.level === 'week' ? 't2-gold' : '')}>
        {st?.level === 'recovering' ? `Recuperando · mais ${Math.max(1, st.left)} h` : st?.level === 'week' ? 'Treinado nesta semana · pronto' : 'Pronto para treinar'}
        {st?.weekSets ? ` · ${st.weekSets} séries na semana` : ''}
      </p>
      {list?.length ? (
        <ul className="t2-card-list">
          {list.slice(0, 6).map((e) => (
            <li key={e.name}>
              <span>{e.name}</span>
              <span className="t2-mono">{e.days.map((d) => DAYS_SHORT[d.day]).join(', ') || e.blocks.join(', ')}</span>
            </li>
          ))}
        </ul>
      ) : <p className="t2-dim">Nenhum exercício do plano trabalha este músculo.</p>}
    </section>
  )
}

export default function Home02({ world, status, toggleGym, go, poster }) {
  const { data, update } = useStore()
  const t = today()
  const k = ymd(t)
  const log = data.logs[k]
  const plan = planFor(data, t)
  const gb = blockFor(data.gym, t)
  const seq = streak(data)
  const gm = useMemo(() => gymMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const rm = useMemo(() => runMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const exercises = useMemo(() => exercisesByMuscle(data, t), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const [sel, setSel] = useState(null)
  const [runForm, setRunForm] = useState(false)
  const [day, setDay] = useState(null)
  const ref = useRef(null)
  const tags = useRef({})
  const gymToday = hasGym(plan.gym), runToday = hasRun(plan.run)
  const hot = Object.entries(status).filter(([, x]) => x.level === 'recovering').sort((a, b) => b[1].amount - a[1].amount)
  const anchored = hot.slice(0, HOT_MAX).map(([m]) => m)

  // rótulos presos ao corpo: a cena chama a cada quadro e eles só mudam transform
  const key = anchored.join(',')
  useEffect(() => {
    if (!world || poster) return undefined
    world.setOnFrame((project) => {
      // de cima para baixo; quem ficar a menos de TAG_GAP do anterior desce (rótulos não se cobrem)
      const pts = []
      for (const m of anchored) {
        const el = tags.current[m]
        if (!el) continue
        const p = project(m)
        if (!p || !p.front) { el.style.opacity = '0'; continue }
        pts.push({ el, x: p.x, y: p.y })
      }
      pts.sort((a, b) => a.y - b.y)
      let last = -Infinity
      for (const p of pts) {
        const y = Math.max(p.y, last + TAG_GAP)
        last = y
        p.el.style.opacity = ''
        p.el.style.transform = `translate3d(${Math.round(p.x)}px, ${Math.round(y)}px, 0)`
      }
    })
    return () => world.setOnFrame(null)
  }, [world, poster, key]) // eslint-disable-line react-hooks/exhaustive-deps

  // entrada do HUD (uma vez): título e leituras sobem em cascata
  useMotion(ref, ({ q, reduce }) => {
    if (reduce) return undefined
    gsap.from(q('[data-in]'), { opacity: 0, y: 18, duration: 0.7, ease: 't2-enter', stagger: 0.07, delay: 0.6 })
    return undefined
  }, [])

  const saveRun = (f) => {
    update((d) => {
      d.logs[k] = d.logs[k] || {}
      d.logs[k].run = { ...runLogFrom(d, t, f), at: new Date().toISOString() }
    })
    setRunForm(false)
  }
  // músculo aberto no card: acende no corpo e o resto apaga
  useEffect(() => {
    if (!world) return undefined
    world.setFocus(sel ? [sel] : null)
    return () => world.setFocus(null)
  }, [world, sel])

  // o card ocupa o lugar da lista; ao fechar, o foco volta ao botão do músculo
  const back = useRef(null)
  const closeCard = () => { back.current = sel; setSel(null) }
  useEffect(() => {
    if (sel || !back.current) return
    ref.current?.querySelector(`.t2-rec [data-m="${back.current}"]`)?.focus({ preventScroll: true })
    back.current = null
  }, [sel])
  const undoRun = () => update((d) => { delete d.logs[k].run; if (!d.logs[k].gym) delete d.logs[k] })

  return (
    <div className="t2-page t2-home" ref={ref}>
      <section className="t2-hud-l" aria-labelledby="t2-h1">
        <p className="t2-kicker" data-in>Estação 01 · Hoje · {DAYS_SHORT[dow(t)]} {t.getDate()} {MONTHS[t.getMonth()].slice(0, 3).toLowerCase()} · S{weekOfMonth(t)}</p>
        <h1 id="t2-h1" className="t2-h1" data-in>
          {gymToday ? plan.gym.title || 'Treino' : runToday ? `Corrida de ${fmt(+plan.run.distance, 1)} km` : 'Descanso'}
        </h1>
        <p className="t2-lead" data-in>
          {DAYS[dow(t)]}{gb?.name ? `, bloco ${gb.name.toLowerCase()}` : ''}.{' '}
          {gymToday && (log?.gym ? `Feito: ~${fmt(log.gym.kcal)} kcal.` : `${plan.gym.exercises.length} exercícios, ${plan.gym.exercises.reduce((a, e) => a + (+e.sets || 3), 0)} séries.`)}
          {!gymToday && runToday && !log?.run && ` ${plan.run.type}${plan.run.pace ? `, pace ${plan.run.pace}/km` : ''}.`}
          {log?.run && ` Corrida feita: ${fmt(log.run.distance, 1)} km em ${durStr(log.run.minutes)}.`}
          {!gymToday && !runToday && !log?.run && ' Nada no plano: o corpo recupera.'}
        </p>
        <div className="t2-actions" data-in aria-live="polite">
          {gymToday && (log?.gym
            ? <button type="button" className="t2-btn t2-btn-ghost" onClick={toggleGym}>Desfazer o treino</button>
            : <button type="button" className="t2-btn t2-btn-gold" onClick={toggleGym}>Concluir o treino</button>)}
          {runToday && (log?.run
            ? <button type="button" className="t2-btn t2-btn-ghost" onClick={undoRun}>Desfazer a corrida</button>
            : <button type="button" className={'t2-btn ' + (gymToday ? 't2-btn-ghost' : 't2-btn-aqua')} onClick={() => setRunForm(true)}>Registrar a corrida</button>)}
          <button type="button" className="t2-link" onClick={() => setDay(t)}>Abrir o dia</button>
          {gymToday && <button type="button" className="t2-link" onClick={() => go('gym')}>Ver a semana em volta do corpo</button>}
        </div>
        <dl className="t2-read" data-in>
          <div><dt>Sequência</dt><dd>{seq}<small> d</small></dd></div>
          <div><dt>Treinos</dt><dd>{gm.count}<small>{gm.planned > 0 ? `/${gm.planned}` : ''}</small></dd></div>
          <div><dt>Corrida</dt><dd>{fmt(rm.km, 1)}<small> km</small></dd></div>
          <div><dt>Kcal mês</dt><dd>{fmt(gm.kcal + rm.kcal)}</dd></div>
        </dl>
      </section>

      <section className="t2-hud-r" aria-labelledby="t2-rec-h" data-in>
        <h2 id="t2-rec-h" className="t2-kicker">Em recuperação · {hot.length || 'nenhum'}</h2>
        {sel ? <MuscleCard k={sel} st={status[sel]} list={exercises[sel]} onClose={closeCard} />
          : hot.length ? (
          <ul className="t2-rec">
            {hot.map(([m, x]) => (
              <li key={m}>
                <button type="button" data-m={m} onClick={() => setSel(m)}>
                  <span className="t2-sonar" aria-hidden="true" />
                  <span>{MUSCLES[m].label}</span>
                  <span className="t2-mono">{Math.max(1, x.left)} h</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="t2-dim">Todos os grupos prontos para treinar.</p>}
        <p className="t2-legend t2-mono">
          <span><span className="t2-l t2-l-hot" />recuperando</span>
          <span><span className="t2-l t2-l-gold" />treinado na semana</span>
          <span><span className="t2-l t2-l-fresh" />pronto</span>
        </p>
      </section>

      {/* rótulos ancorados: espelham a lista acima (mesmo botão, mesma ação); a cena os posiciona */}
      {!poster && world && (
        <div className="t2-tags">
          {anchored.map((m) => (
            <button
              key={m} type="button" className="t2-tag" ref={(el) => { tags.current[m] = el }} tabIndex={-1} aria-hidden="true"
              onClick={() => setSel(m)}
            >
              {MUSCLES[m].label} <span>{Math.max(1, status[m].left)} h</span>
            </button>
          ))}
        </div>
      )}

      {runForm && <RunDoneForm date={t} plan={plan.run} existing={log?.run} onSave={saveRun} onClose={() => setRunForm(false)} />}
      {day && <DayModal date={day} onClose={() => setDay(null)} />}
    </div>
  )
}
