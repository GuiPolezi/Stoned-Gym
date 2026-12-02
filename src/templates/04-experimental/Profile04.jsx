import { useRef } from 'react'
import { useStore } from '../../store'
import { ACTIVITY, GOALS, bmi, bmiLabel, bmr, bodyFatNavy, calorieTarget, fmt, hrMax, hrZones, parseDuration, tdee, vdot, vo2Class, vo2Cooper, vo2Uth } from '../../lib/calc'
import { gsap, useMotion } from '../shared/motion'

/*
 * Perfil do T04: "Seus números" como espécime tipográfico. Cada métrica é uma linha de pôster
 * (número em Anybody, rótulo e método em Onest); as zonas de FC viram barras com o texto dentro.
 * As medidas no fim editam o perfil ao vivo (só na memória desta prévia).
 */

const FIELDS = [
  ['weight', 'Peso', 'kg'], ['height', 'Altura', 'cm'], ['age', 'Idade', 'anos'],
  ['waist', 'Cintura', 'cm'], ['neck', 'Pescoço', 'cm'], ['hip', 'Quadril', 'cm'],
  ['restHR', 'FC de repouso', 'bpm'], ['maxHR', 'FC máxima medida', 'bpm'],
]

function rows(p) {
  const w = +p.weight
  const bf = bodyFatNavy(p)
  const b = bmr(p)
  const g = GOALS.find((x) => x.v === p.goal) || GOALS[1]
  const act = ACTIVITY.find((x) => x.v === +p.activity)
  const fiveK = parseDuration(p.best5k)
  const vo2s = [vo2Uth(p), vo2Cooper(p), fiveK ? vdot(5, fiveK) : null].filter((v) => v)
  const vo2 = vo2s.length ? vo2s.reduce((a, v) => a + v, 0) / vo2s.length : null
  const v = bmi(p)
  return [
    { k: 'bmi', n: fmt(v, 1), u: '', l: 'IMC', m: bmiLabel(v) },
    { k: 'bf', n: fmt(bf, 1), u: '%', l: 'Gordura corporal', m: bf == null ? 'Informe cintura e pescoço (e quadril, se mulher)' : 'Fórmula da Marinha dos EUA' },
    { k: 'bmr', n: fmt(b?.value), u: 'kcal', l: 'Metabolismo basal', m: b?.method || 'Informe peso, altura e idade' },
    { k: 'tdee', n: fmt(tdee(p)), u: 'kcal', l: 'Gasto diário', m: act ? `Atividade: ${act.l.toLowerCase()}` : 'Fator de atividade 1,55' },
    { k: 'goal', n: fmt(calorieTarget(p)), u: 'kcal', l: 'Meta calórica', m: `Objetivo: ${g.l.toLowerCase()}` },
    { k: 'hr', n: fmt(hrMax(p)), u: 'bpm', l: 'FC máxima', m: +p.maxHR ? 'Medida' : 'Tanaka: 208 − 0,7 × idade' },
    { k: 'vo2', n: fmt(vo2, 1), u: 'ml/kg/min', l: 'VO₂máx', m: vo2 == null ? 'Informe FC de repouso, Cooper ou 5 km' : `${vo2Class(vo2, p.sex)} · média de ${vo2s.length} ${vo2s.length === 1 ? 'método' : 'métodos'}` },
    { k: 'prot', n: w ? `${fmt(w * 1.6)}–${fmt(w * 2.2)}` : '—', u: 'g', l: 'Proteína por dia', m: '1,6 a 2,2 g por kg' },
    { k: 'water', n: w ? fmt((w * 35) / 1000, 1) : '—', u: 'L', l: 'Água por dia', m: '~35 ml por kg' },
  ]
}

export default function Profile04() {
  const { data, update } = useStore()
  const p = data.profile
  const zones = hrZones(p)
  const max = hrMax(p)
  const floor = zones.length ? Math.max(0, zones[0].lo - 20) : 0
  const ref = useRef(null)
  const set = (k, v) => update((d) => { d.profile[k] = v })

  // entrada: os números esticam da largura mínima até a deles (power4.out), as barras crescem
  useMotion(ref, ({ q, reduce }) => {
    if (reduce) return undefined
    gsap.timeline({ delay: 0.05 })
      .from(q('.t4-rule'), { scaleX: 0, transformOrigin: '0 50%', duration: 0.4, ease: 'power4.out', stagger: 0.05 })
      .fromTo(q('.t4-spec-n'), { '--w': 50 }, { '--w': 125, duration: 0.8, ease: 'power4.out', stagger: 0.04 }, 0.1)
      .from(q('.t4-zbar'), { scaleX: 0, transformOrigin: '0 50%', duration: 0.5, ease: 'steps(6)', stagger: 0.06 }, 0.4)
    return undefined
  }, [])

  return (
    <article className="t4-page" ref={ref}>
      <section className="t4-hero t4-hero-text" aria-labelledby="t4-pf-h">
        <div className="t4-sec-head">
          <span className="t4-idx">01</span>
          <p className="t4-label">Perfil · espécime</p>
        </div>
        <hr className="t4-rule" />
        <h1 id="t4-pf-h" className="t4-display t4-display-xl">Seus números</h1>
        <p className="t4-lead">
          {p.name || 'Sem nome'}{p.age ? `, ${p.age} anos` : ''}{p.height ? `, ${p.height} cm` : ''}{p.weight ? `, ${fmt(+p.weight, 1)} kg` : ''}.
          {' '}Tudo aqui é estimativa por fórmula, não diagnóstico.
        </p>
      </section>

      <section className="t4-sec" aria-labelledby="t4-spec-h">
        <div className="t4-sec-head">
          <span className="t4-idx">02</span>
          <h2 id="t4-spec-h" className="t4-label">Métricas</h2>
        </div>
        <hr className="t4-rule" />
        <dl className="t4-spec">
          {rows(p).map((r, i) => (
            <div key={r.k} className="t4-spec-row">
              <span className="t4-spec-i" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <dt>{r.l}<span className="t4-spec-m">{r.m}</span></dt>
              <dd><span className="t4-spec-n" style={{ '--w': 125 }}>{r.n}</span>{r.u && r.n !== '—' && <span className="t4-spec-u"> {r.u}</span>}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="t4-sec" aria-labelledby="t4-zones-h">
        <div className="t4-sec-head">
          <span className="t4-idx">03</span>
          <h2 id="t4-zones-h" className="t4-label">Zonas de frequência cardíaca{+p.restHR ? ' · Karvonen' : ' · % da FC máxima'}</h2>
        </div>
        <hr className="t4-rule" />
        {zones.length ? (
          <ol className="t4-zones">
            {zones.map((z) => {
              const span = Math.max(1, max - floor)
              return (
                <li key={z.z} className={'t4-z t4-z' + z.z}>
                  <span className="t4-ztext">
                    <b>Z{z.z}</b> {z.name} <span className="t4-znum">{z.lo}–{z.hi} bpm</span>
                  </span>
                  <span className="t4-ztrack" aria-hidden="true">
                    <span className="t4-zbar" style={{ left: `${((z.lo - floor) / span) * 100}%`, width: `${((z.hi - z.lo) / span) * 100}%` }} />
                  </span>
                </li>
              )
            })}
          </ol>
        ) : <p className="t4-note">Informe a idade (ou a FC máxima) para calcular as zonas.</p>}
      </section>

      <section className="t4-sec" aria-labelledby="t4-adj-h">
        <div className="t4-sec-head">
          <span className="t4-idx">04</span>
          <h2 id="t4-adj-h" className="t4-label">Medidas · mude e veja os números acima</h2>
        </div>
        <hr className="t4-rule" />
        <div className="t4-form">
          {FIELDS.filter(([k]) => k !== 'hip' || p.sex === 'f').map(([k, l, u]) => (
            <label key={k} className="t4-field">
              <span>{l} <small>({u})</small></span>
              <input type="number" inputMode="decimal" step="any" min="0" value={p[k] ?? ''} onChange={(e) => set(k, e.target.value)} />
            </label>
          ))}
          <label className="t4-field">
            <span>Objetivo</span>
            <select value={p.goal || 'maintain'} onChange={(e) => set('goal', e.target.value)}>
              {GOALS.map((g) => <option key={g.v} value={g.v}>{g.l}</option>)}
            </select>
          </label>
          <label className="t4-field">
            <span>Atividade</span>
            <select value={String(p.activity || 1.55)} onChange={(e) => set('activity', +e.target.value)}>
              {ACTIVITY.map((a) => <option key={a.v} value={String(a.v)}>{a.l}</option>)}
            </select>
          </label>
        </div>
        <p className="t4-note">Prévia: as mudanças valem só nesta aba. O perfil de verdade fica na tela Perfil do app.</p>
      </section>
    </article>
  )
}
