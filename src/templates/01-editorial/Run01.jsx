import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../../store'
import Planner from '../../components/Planner'
import { DayActions } from '../../components/DayPanel'
import { runMonth } from '../../components/Stats'
import { MONTHS, today } from '../../lib/dates'
import { durStr, fmt, paceStr, riegel } from '../../lib/calc'
import { ScrollTrigger, SplitText, gsap, useMotion } from '../shared/motion'
import { routePath } from './route'

/*
 * Corrida do T01 como reportagem longa: manchete com os km do mês, percurso que se desenha
 * conforme a leitura (scrub 1:1 com o scroll — exceção justificada da top-design), números em
 * pull-quote, km por semana como gráfico editorial, diário, o dia de hoje e o plano.
 */

const W = 1000, H = 260

function Route({ s, goal, planned, y, m, reduce }) {
  const d = useMemo(() => routePath(y, m, W, H), [y, m])
  const path = useRef(null)
  const prog = useRef(null)
  const fig = useRef(null)
  const [marks, setMarks] = useState([])
  const f = Math.min(1, s.km / goal)

  // posições dos marcadores (datas) ao longo do traçado: medidas depois do render
  useLayoutEffect(() => {
    const el = path.current
    if (!el) return
    const L = el.getTotalLength()
    let cum = 0
    setMarks(s.runs.map((r) => {
      cum += r.distance
      const pt = el.getPointAtLength(L * Math.min(1, cum / goal))
      return { x: pt.x, y: pt.y, label: `${r.date.getDate()}/${r.date.getMonth() + 1}`, key: r.date.getTime() }
    }))
  }, [d, s, goal])

  // traço: com reduced motion já nasce no ponto final; senão acompanha a leitura
  useLayoutEffect(() => {
    const el = prog.current
    if (!el) return undefined
    const L = path.current.getTotalLength()
    el.style.strokeDasharray = `${L}`
    if (reduce) { el.style.strokeDashoffset = `${L * (1 - f)}`; return undefined }
    const tw = gsap.fromTo(el, { strokeDashoffset: L }, {
      strokeDashoffset: L * (1 - f), ease: 'none',
      scrollTrigger: { trigger: fig.current, start: 'top 85%', end: 'bottom 45%', scrub: true },
    })
    return () => { tw.scrollTrigger?.kill(); tw.kill() }
  }, [d, f, reduce])

  return (
    <figure className="t1-route" ref={fig}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Percurso do mês: ${fmt(s.km, 1)} quilômetros` + (planned >= 0.5 ? ` de ${fmt(planned, 0)} planejados` : '')}>
        <path d={d} ref={path} className="t1-route-base" />
        <path d={d} ref={prog} className="t1-route-run" />
        {marks.map((p) => (
          <g key={p.key} transform={`translate(${p.x} ${p.y})`} className="t1-route-mark">
            <circle r="4" />
            <text y="-12" textAnchor="middle">{p.label}</text>
          </g>
        ))}
        <text x={W - 40} y={24} textAnchor="end" className="t1-route-goal">{planned >= 0.5 ? `meta · ${fmt(planned, 0)} km` : 'sem meta no plano'}</text>
      </svg>
      <figcaption><span className="t1-label">Fig. 1</span> O percurso do mês. Cada ponto é uma corrida; o traço chega até onde os seus quilômetros levaram.</figcaption>
    </figure>
  )
}

export default function Run01({ reduce }) {
  const { data } = useStore()
  const t = today()
  const [ym, setYm] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const s = useMemo(() => runMonth(data, ym.y, ym.m), [data, ym])
  const prev = useMemo(() => { const d = new Date(ym.y, ym.m - 1, 1); return runMonth(data, d.getFullYear(), d.getMonth()) }, [data, ym])
  const goal = Math.max(s.plannedKm, s.km, 1) // só para a escala do traço; o texto mostra a meta real
  const delta = s.best && prev.best ? s.best.v - prev.best.v : null
  const preds = s.best ? [[5, '5 km'], [10, '10 km'], [21.0975, 'Meia maratona'], [42.195, 'Maratona']].map(([d, l]) => ({ l, d, t: riegel(s.best.run.distance, s.best.run.minutes, d) })) : []
  const maxWeek = Math.max(1, ...s.weeks.map((w) => w.value))
  const isNow = ym.y === t.getFullYear() && ym.m === t.getMonth()
  const shift = (n) => { const d = new Date(ym.y, ym.m + n, 1); setYm({ y: d.getFullYear(), m: d.getMonth() }) }
  const ref = useRef(null)
  const mon = MONTHS[ym.m].toLowerCase()

  useMotion(ref, ({ q, reduce: r }) => {
    if (r) return undefined
    const split = new SplitText(q('.t1-h1'), { type: 'words', mask: 'words' })
    gsap.from(split.words, { yPercent: 110, duration: 0.9, ease: 't1-reveal', stagger: 0.08, delay: 0.15 })
    gsap.from(q('.t1-lead, .t1-dateline'), { opacity: 0, y: 16, duration: 0.6, ease: 't1-reveal', stagger: 0.08, delay: 0.45 })
    q('.t1-chapter').forEach((ch) => {
      gsap.from(ch.querySelectorAll('[data-rise]'), {
        opacity: 0, y: 32, duration: 0.8, ease: 't1-reveal', stagger: 0.08,
        scrollTrigger: { trigger: ch, start: 'top 80%', once: true },
      })
    })
    gsap.from(q('.t1-weeks i'), {
      scaleX: 0, duration: 1, ease: 't1-reveal', stagger: 0.06, transformOrigin: '0 50%',
      scrollTrigger: { trigger: q('.t1-weeks')[0], start: 'top 85%', once: true },
    })
    ScrollTrigger.refresh()
    return () => split.revert()
  }, [ym.y, ym.m])

  return (
    <article className="t1-page t1-run" ref={ref}>
      <header className="t1-hero t1-hero-run">
        <div className="t1-hero-text">
          <div className="t1-dateline t1-edition">
            <span className="t1-label">Corrida · edição de {mon} de {ym.y}</span>
            <span className="t1-pager">
              <button type="button" className="t1-link" onClick={() => shift(-1)}>← mês anterior</button>
              {!isNow && <button type="button" className="t1-link" onClick={() => shift(1)}>próximo mês →</button>}
            </span>
          </div>
          <h1 className="t1-h1" key={ym.y * 12 + ym.m}><em>{fmt(s.km, 1)} km</em>{s.plannedKm >= 0.5 ? <> de {fmt(s.plannedKm, 0)}</> : null}.</h1>
          <p className="t1-lead">
            {s.runs.length
              ? <>{s.runs.length} {s.runs.length === 1 ? 'corrida' : 'corridas'} em {mon}, a maior com <b>{fmt(s.longest, 1)} km</b>, num pace médio de <b>{paceStr(s.pace)}/km</b>.</>
              : <>Nenhuma corrida registrada em {mon} ainda. {s.plannedKm >= 0.5 ? `O plano do mês soma ${fmt(s.plannedKm, 0)} km.` : 'Não há corridas no plano deste mês.'}</>}
          </p>
        </div>
      </header>

      <Route s={s} goal={goal} planned={s.plannedKm} y={ym.y} m={ym.m} reduce={reduce} />

      <section className="t1-chapter" aria-labelledby="t1-r1">
        <p className="t1-num" data-rise aria-hidden="true">I</p>
        <h2 id="t1-r1" data-rise>O fôlego</h2>
        <div className="t1-ch-body t1-figures">
          <blockquote className="t1-pull" data-rise>
            <b>{s.best ? fmt(s.best.v, 1) : '—'}</b>
            <span>
              VO₂ estimado (VDOT de Daniels) na melhor corrida do mês
              {delta != null && <>, <em className={delta >= 0 ? 't1-up' : ''}>{delta >= 0 ? '+' : ''}{fmt(delta, 1)}</em> em relação ao mês anterior</>}
            </span>
          </blockquote>
          <dl className="t1-stats" data-rise>
            <div><dt>Tempo correndo</dt><dd>{fmt(s.min / 60, 1)}<small> h</small></dd></div>
            <div><dt>Calorias estimadas</dt><dd>{fmt(s.kcal)}<small> kcal</small></dd></div>
            <div><dt>Carga de treino</dt><dd>{fmt(s.load)}<small> km × intensidade</small></dd></div>
            <div><dt>Maior corrida</dt><dd className="t1-run">{fmt(s.longest, 1)}<small> km</small></dd></div>
          </dl>
        </div>
      </section>

      <section className="t1-chapter" aria-labelledby="t1-r2">
        <p className="t1-num" data-rise aria-hidden="true">II</p>
        <h2 id="t1-r2" data-rise>Semana a semana</h2>
        <div className="t1-ch-body">
          {/* key por mês: nós novos a cada troca — o revert do contexto anterior repunha a largura antiga */}
          <ol className="t1-weeks" aria-label="Quilômetros por semana" key={ym.y * 12 + ym.m}>
            {s.weeks.map((w) => (
              <li key={w.label} data-rise>
                <span>{w.label}</span>
                <span className="t1-weeks-bar"><i style={{ transform: `scaleX(${w.value / maxWeek})` }} /></span>
                <b>{fmt(w.value, 1)} km</b>
              </li>
            ))}
          </ol>
          {s.runs.length > 0 && (
            <table className="t1-log" data-rise>
              <caption className="t1-label">Diário de {mon}</caption>
              <thead><tr><th scope="col">Dia</th><th scope="col">Tipo</th><th scope="col">Distância</th><th scope="col">Tempo</th><th scope="col">Pace</th></tr></thead>
              <tbody>
                {s.runs.map((r) => (
                  <tr key={r.date.getTime()}>
                    <td>{r.date.getDate()}/{r.date.getMonth() + 1}</td>
                    <td>{r.type}</td>
                    <td>{fmt(r.distance, 1)} km</td>
                    <td>{durStr(r.minutes)}</td>
                    <td>{paceStr(r.minutes / r.distance)}/km</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {preds.length > 0 && (
        <section className="t1-chapter" aria-labelledby="t1-r3">
          <p className="t1-num" data-rise aria-hidden="true">III</p>
          <h2 id="t1-r3" data-rise>Se a prova fosse hoje</h2>
          <div className="t1-ch-body">
            <p className="t1-deck" data-rise>Pela melhor corrida de {mon} ({fmt(s.best.run.distance, 1)} km), com a fórmula de Riegel. É uma estimativa.</p>
            <dl className="t1-preds" data-rise>
              {preds.map((p) => <div key={p.l}><dt>{p.l}</dt><dd>{durStr(p.t)}<small>{paceStr(p.t / p.d)}/km</small></dd></div>)}
            </dl>
          </div>
        </section>
      )}

      <section className="t1-chapter" aria-labelledby="t1-r4">
        <p className="t1-num" data-rise aria-hidden="true">{preds.length ? 'IV' : 'III'}</p>
        <h2 id="t1-r4" data-rise>Hoje e o plano</h2>
        <div className="t1-ch-body t1-planner" data-rise>
          <DayActions date={t} />
          <Planner area="run" />
        </div>
      </section>
    </article>
  )
}
