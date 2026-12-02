import { useMemo, useRef, useState } from 'react'
import { useStore } from '../../store'
import { DayModal, RunDoneForm } from '../../components/DayPanel'
import { VideoModal } from '../../components/Exercise'
import { gymMonth, runMonth } from '../../components/Stats'
import { DAYS, DAYS_SHORT, MONTHS, addDays, dow, mondayOf, today, weekOfMonth, ymd } from '../../lib/dates'
import { blockFor, hasGym, hasRun, muscleStatus, planFor, runLogFrom, streak } from '../../lib/model'
import { MUSCLES, MUSCLE_KEYS } from '../../lib/muscles'
import { durStr, fmt } from '../../lib/calc'
import { gsap, useMotion } from '../shared/motion'
import LiquidNumber from './LiquidNumber'

/*
 * Início do T04: um pôster suíço. 01 o número do dia gigante (shader líquido), 02 o treino de
 * hoje, 03 os músculos em largura variável (estreito e vermelho = descansando, largo = pronto),
 * 04 o mês em números, 05 a semana. Seções numeradas, réguas de 2 px, raio 0.
 */

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

/** largura (eixo wdth 50–150) de cada estado: quanto mais cansado, mais espremido */
const widthOf = (x) => (x.level === 'recovering' ? Math.round(50 + (1 - x.amount) * 40) : x.level === 'week' ? 110 : 150)
const stateText = (x) => (x.level === 'recovering' ? `descansando, mais ${Math.max(1, x.left)} h` : x.level === 'week' ? 'treinado nesta semana, pronto' : 'pronto')

function weekCells(data, t) {
  const mon = mondayOf(t), tk = ymd(t)
  return DAYS.map((name, i) => {
    const d = addDays(mon, i), k = ymd(d), p = planFor(data, d), lg = data.logs[k]
    const need = +hasGym(p.gym) + +hasRun(p.run)
    const got = +(hasGym(p.gym) && !!lg?.gym) + +(hasRun(p.run) && !!lg?.run)
    let state = 'descanso'
    if (need === 0) state = lg?.gym || lg?.run ? 'extra' : 'descanso'
    else if (got === need) state = 'feito'
    else if (got > 0) state = 'em parte'
    else if (k === tk) state = 'hoje'
    else if (k < tk) state = 'não feito'
    else state = 'planejado'
    return { name, short: DAYS_SHORT[i], d, k, state, today: k === tk }
  })
}

export default function Home04({ liquid, reduce, openBody, toggleGym }) {
  const { data, update } = useStore()
  const t = today()
  const k = ymd(t)
  const log = data.logs[k]
  const plan = planFor(data, t)
  const gb = blockFor(data.gym, t)
  const seq = streak(data)
  const status = useMemo(() => muscleStatus(data), [data])
  const gm = useMemo(() => gymMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const rm = useMemo(() => runMonth(data, t.getFullYear(), t.getMonth()), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const [metric, setMetric] = useState('seq')
  const [runForm, setRunForm] = useState(false)
  const [day, setDay] = useState(null)
  const [video, setVideo] = useState(null)
  const ref = useRef(null)

  const metrics = {
    seq: { label: 'Sequência', text: String(seq), caption: seq === 1 ? 'dia seguido no plano' : 'dias seguidos no plano' },
    km: { label: 'Km no mês', text: fmt(rm.km, 1), caption: `km corridos em ${MONTHS[t.getMonth()].toLowerCase()}` },
    kcal: { label: 'Kcal no mês', text: fmt(gm.kcal + rm.kcal), caption: `kcal estimadas em ${MONTHS[t.getMonth()].toLowerCase()}` },
  }
  const m = metrics[metric]
  const muscles = MUSCLE_KEYS.map((key) => ({ key, ...status[key] }))
    .sort((a, b) => widthOf(a) - widthOf(b) || b.left - a.left)
  const resting = muscles.filter((x) => x.level === 'recovering').length
  const cells = weekCells(data, t)
  const gymToday = hasGym(plan.gym), runToday = hasRun(plan.run)
  const adh = gm.adherence == null ? '—' : fmt(Math.min(100, gm.adherence))

  const saveRun = (f) => {
    update((d) => {
      d.logs[k] = d.logs[k] || {}
      d.logs[k].run = { ...runLogFrom(d, t, f), at: new Date().toISOString() }
    })
    setRunForm(false)
  }
  const undoRun = () => update((d) => { delete d.logs[k].run; if (!d.logs[k].gym) delete d.logs[k] })

  // entrada: réguas riscam a tela, os músculos esticam da largura média até a deles (power4.out),
  // os números do mês embaralham em 4 quadros. Em reduced motion, tudo já no estado final.
  useMotion(ref, ({ q, reduce: r }) => {
    if (r) return undefined
    const tl = gsap.timeline({ delay: 0.05 })
    tl.from(q('.t4-rule'), { scaleX: 0, transformOrigin: '0 50%', duration: 0.4, ease: 'power4.out', stagger: 0.05 })
    // o GSAP não lê o --w inline de forma confiável: o destino vem do data-w
    q('.t4-m').forEach((el, i) => {
      tl.fromTo(el, { '--w': 100 }, {
        '--w': +el.dataset.w, duration: 0.9, ease: 'power4.out',
        onComplete: () => el.style.setProperty('--w', el.dataset.w), // o estado pode ter mudado no meio
      }, 0.2 + i * 0.025)
    })
    // o valor certo é sempre o do último render (data-final): se os dados mudarem no meio, ele vence
    const nums = q('[data-scramble]')
    const settle = (el) => { if (el.firstChild) el.firstChild.nodeValue = el.dataset.final }
    nums.forEach((el, i) => {
      const o = { p: 0 }
      tl.to(o, {
        p: 1, duration: 0.32, ease: 'steps(4)',
        onUpdate: () => {
          if (!el.firstChild) return
          if (o.p < 1) el.firstChild.nodeValue = el.dataset.final.replace(/\d/g, () => Math.floor(Math.random() * 10))
          else settle(el)
        },
      }, 0.35 + i * 0.05)
    })
    return () => nums.forEach(settle)
  }, [])

  return (
    <article className="t4-page" ref={ref}>
      {/* 01 — o número do dia */}
      <section className="t4-hero" aria-labelledby="t4-h1">
        <div className="t4-sec-head">
          <span className="t4-idx">01</span>
          <div className="t4-switch" role="group" aria-label="Número em destaque">
            {Object.entries(metrics).map(([key, x]) => (
              <button key={key} type="button" className="t4-chip" aria-pressed={metric === key} onClick={() => setMetric(key)}>{x.label}</button>
            ))}
          </div>
        </div>
        <hr className="t4-rule" />
        <h1 id="t4-h1" className="t4-sr">{m.label}: {m.text} {m.caption}</h1>
        <div className="t4-stage"><LiquidNumber text={m.text} live={liquid && !reduce} /></div>
        <p className="t4-caption" aria-hidden="true">{m.caption}</p>
      </section>

      {/* 02 — hoje */}
      <section className="t4-sec t4-today" aria-labelledby="t4-today-h">
        <div className="t4-sec-head">
          <span className="t4-idx">02</span>
          <p className="t4-label">Hoje · {DAYS[dow(t)]} · semana {weekOfMonth(t)}{gb?.name ? ` · bloco ${gb.name.toLowerCase()}` : ''}</p>
        </div>
        <hr className="t4-rule" />
        <h2 id="t4-today-h" className="t4-display">
          {gymToday ? plan.gym.title || 'Treino' : runToday ? `Corrida ${fmt(+plan.run.distance, 1)} km` : 'Descanso'}
        </h2>
        <p className="t4-lead">
          {gymToday && <>{plan.gym.exercises.length} exercícios, {plan.gym.exercises.reduce((a, e) => a + (+e.sets || 3), 0)} séries.</>}
          {gymToday && log?.gym && <> Feito: ~{fmt(log.gym.kcal)} kcal.</>}
          {!gymToday && runToday && <>{plan.run.type}{plan.run.pace ? `, pace ${plan.run.pace}/km` : ''}.</>}
          {!gymToday && !runToday && 'Nada no plano para hoje. O descanso também conta.'}
          {log?.run && <> Corrida feita: {fmt(log.run.distance, 1)} km em {durStr(log.run.minutes)}.</>}
        </p>
        <div className="t4-actions" aria-live="polite">
          {gymToday && (log?.gym
            ? <button type="button" className="t4-btn t4-btn-line" onClick={toggleGym}>Desfazer o treino</button>
            : <button type="button" className="t4-btn t4-btn-klein" onClick={toggleGym}>Marcar treino como feito</button>)}
          {runToday && (log?.run
            ? <button type="button" className="t4-btn t4-btn-line" onClick={undoRun}>Desfazer a corrida</button>
            : <button type="button" className={'t4-btn ' + (gymToday ? 't4-btn-line' : 't4-btn-klein')} onClick={() => setRunForm(true)}>Registrar a corrida</button>)}
          <button type="button" className="t4-link" onClick={() => setDay(t)}>Abrir o dia</button>
        </div>
        {gymToday && (
          <ol className="t4-ex">
            {plan.gym.exercises.map((e, i) => (
              <li key={e.id}>
                <span className="t4-ex-n">{String(i + 1).padStart(2, '0')}</span>
                <span className="t4-ex-name">{e.name}</span>
                <span className="t4-ex-meta">{e.sets || 3} × {e.reps || '—'}{e.machine ? ` · ${e.machine}` : ''}</span>
                {e.video ? <button type="button" className="t4-link" onClick={() => setVideo(e)} aria-label={`Ver o vídeo de ${e.name}`}>Vídeo</button> : <span />}
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* 03 — músculos em largura variável */}
      <section className="t4-sec" aria-labelledby="t4-mus-h">
        <div className="t4-sec-head">
          <span className="t4-idx">03</span>
          <h2 id="t4-mus-h" className="t4-label">Músculos · {resting ? `${resting} descansando` : 'todos prontos'}</h2>
        </div>
        <hr className="t4-rule" />
        <p className="t4-note">Estreito e vermelho: descansando. Largo: pronto para treinar.</p>
        <ul className="t4-wall">
          {muscles.map((x) => (
            <li key={x.key} className={'t4-mw is-' + x.level}>
              <span className="t4-m" data-w={widthOf(x)} style={{ '--w': widthOf(x) }}>{MUSCLES[x.key].label}</span>
              <span className="t4-m-st"><span className="t4-sr">: </span>{x.level === 'recovering' ? `${Math.max(1, x.left)} h` : x.level === 'week' ? 'semana' : 'pronto'}</span>
              <span className="t4-sr">, {stateText(x)}</span>
            </li>
          ))}
        </ul>
        <button type="button" className="t4-btn t4-btn-line" onClick={openBody} aria-haspopup="dialog">Abrir o corpo em 3D</button>
      </section>

      {/* 04 — o mês */}
      <section className="t4-sec" aria-labelledby="t4-month-h">
        <div className="t4-sec-head">
          <span className="t4-idx">04</span>
          <h2 id="t4-month-h" className="t4-label">{MONTHS[t.getMonth()]} até hoje</h2>
        </div>
        <hr className="t4-rule" />
        <dl className="t4-figs">
          <div><dt>Treinos</dt><dd><span data-scramble data-final={gm.count}>{gm.count}</span><small>{gm.planned > 0 ? ` /${gm.planned}` : ' sem plano'}</small></dd></div>
          <div><dt>Corrida</dt><dd><span data-scramble data-final={fmt(rm.km, 1)}>{fmt(rm.km, 1)}</span><small> km</small></dd></div>
          <div><dt>Calorias</dt><dd><span data-scramble data-final={fmt(gm.kcal + rm.kcal)}>{fmt(gm.kcal + rm.kcal)}</span><small> kcal</small></dd></div>
          <div><dt>Aderência</dt><dd><span data-scramble data-final={adh}>{adh}</span><small>{gm.adherence == null ? '' : ' %'}</small></dd></div>
        </dl>
      </section>

      {/* 05 — a semana */}
      <section className="t4-sec" aria-labelledby="t4-week-h">
        <div className="t4-sec-head">
          <span className="t4-idx">05</span>
          <h2 id="t4-week-h" className="t4-label">Esta semana</h2>
        </div>
        <hr className="t4-rule" />
        <ol className="t4-week">
          {cells.map((c) => (
            <li key={c.k} className={'is-' + c.state.replace(/\s/g, '-') + (c.today ? ' is-today' : '')}>
              <button type="button" onClick={() => setDay(c.d)} aria-label={`${c.name}: ${c.state}${c.today ? ', hoje' : ''}. Abrir o dia.`}>
                <span className="t4-wk-d" aria-hidden="true">{c.short}</span>
                <span className="t4-wk-n" aria-hidden="true">{c.d.getDate()}</span>
                <span className="t4-wk-s" aria-hidden="true">{cap(c.state)}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      {runForm && (
        <RunDoneForm date={t} plan={plan.run} existing={log?.run} onSave={saveRun} onClose={() => setRunForm(false)} />
      )}
      {day && <DayModal date={day} onClose={() => setDay(null)} />}
      {video && <VideoModal ex={video} onClose={() => setVideo(null)} />}
    </article>
  )
}
