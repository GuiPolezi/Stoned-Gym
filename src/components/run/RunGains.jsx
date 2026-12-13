import { useLayoutEffect, useMemo, useRef } from 'react'
import gsap from 'gsap'
import { useStore } from '../../store'
import { MONTHS, monthWeeks } from '../../lib/dates'
import { durStr, fmt, paceStr, riegel } from '../../lib/calc'
import { runMonth } from '../../lib/stats'
import { Kpi, Title } from '../ui'
import { reduced } from '../plan/shared'
import { RUN_ORDER, plannedKm, runMeta, zColor } from './shared'

const RACES = [[5, '5 km'], [10, '10 km'], [21.0975, 'Meia maratona'], [42.195, 'Maratona']]
const MON = MONTHS.map((x) => x.slice(0, 3).toLowerCase())

/** Ganhos do mês da corrida: 6 KPIs, km por semana (com a meta), km por tipo e previsões de prova. */
export default function RunGains({ y, m }) {
  const { data } = useStore()
  const s = useMemo(() => runMonth(data, y, m), [data, y, m])
  const prev = useMemo(() => { const d = new Date(y, m - 1, 1); return runMonth(data, d.getFullYear(), d.getMonth()) }, [data, y, m])
  const delta = s.best && prev.best ? s.best.v - prev.best.v : null
  const weeks = useMemo(() => monthWeeks(y, m).map((w, i) => ({
    label: 'S' + (i + 1),
    value: s.weeks[i]?.value || 0,
    goal: plannedKm(data, w.filter((d) => d.getMonth() === m)),
  })), [data, y, m, s])
  const wmax = Math.max(5, ...weeks.map((w) => Math.max(w.value, w.goal)))
  const types = RUN_ORDER.filter((x) => s.types[x]).concat(Object.keys(s.types).filter((x) => !RUN_ORDER.includes(x)))
  const tmax = Math.max(1, ...types.map((x) => s.types[x]))
  const best = s.best?.run
  const preds = best ? RACES.map(([d, l]) => ({ l, d, t: riegel(best.distance, best.minutes, d) })) : []
  const box = useRef(null)

  // trocar de mês: barras crescem de novo (a entrada por scroll fica com a página)
  const first = useRef(true)
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return }
    if (reduced() || !box.current) return
    const ctx = gsap.context(() => {
      gsap.from('.rn-tbar-fill', { scaleX: 0, transformOrigin: 'left center', duration: 0.9, ease: 'power3.out', stagger: 0.04 })
      gsap.from('.tr-wbar-fill', { scaleY: 0, transformOrigin: 'bottom center', duration: 0.9, ease: 'power3.out', stagger: 0.06 })
    }, box)
    return () => ctx.revert()
  }, [y, m])

  return (
    <section className="h-sec rn-gains" ref={box}>
      <Title>Ganhos do mês</Title>
      <p className="pf-sec-sub h-sub"><b>{MONTHS[m]} de {y}</b> · estimativas a partir das corridas registradas.</p>
      <div className="h-stats tr-kpis rn-kpis">
        <Kpi label="Distância" value={s.km} decimals={1} suffix=" km" hint={`meta do mês: ${fmt(s.plannedKm, 1)} km`} color="var(--cyan)" />
        <Kpi label="Corridas" value={s.runs.length} hint={s.runs.length ? `maior: ${fmt(s.longest, 1)} km` : 'nenhuma registrada'} color="var(--text)" />
        <Kpi label="Tempo correndo" value={s.min / 60} decimals={1} suffix=" h" hint={s.pace ? `pace médio ${paceStr(s.pace)}/km` : '—'} color="var(--text)" />
        <Kpi label="Calorias" value={s.kcal} suffix=" kcal" hint="equação metabólica ACSM" color="var(--amber)" />
        <Kpi label="VO₂ (VDOT)" value={s.best?.v} decimals={1} color="var(--violet)"
          hint={delta != null ? `${delta >= 0 ? '+' : '−'}${fmt(Math.abs(delta), 1)} vs mês anterior` : s.best ? 'sem corrida ≥ 8 min no mês anterior' : 'melhor corrida ≥ 8 min'} />
        <Kpi label="Carga de treino" value={s.load} hint="km × intensidade do tipo" color="var(--cyan)" />
      </div>

      <div className="rn-charts">
        <div className="h-card tr-vol-card h-anim">
          <div className="tr-vol-head">
            <h3>Km por semana</h3>
            <p>{s.km ? <>Linha = <b>km planejados</b> da semana</> : 'Nenhuma corrida registrada neste mês.'}</p>
          </div>
          <div className="tr-wbars rn-wbars" role="img" aria-label={weeks.map((w) => `${w.label}: ${fmt(w.value, 1)} de ${fmt(w.goal, 1)} km`).join(', ')}>
            {weeks.map((w) => (
              <div key={w.label} className="tr-wbar">
                <b>{w.value ? fmt(w.value, 1) : ''}</b>
                <span className="tr-wbar-t">
                  {w.goal > 0 && <i className="rn-wgoal" style={{ bottom: `${(w.goal / wmax) * 100}%` }} />}
                  <i className="tr-wbar-fill" style={{ height: `${(w.value / wmax) * 100}%` }} />
                </span>
                <span>{w.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="h-card tr-vol-card h-anim">
          <div className="tr-vol-head">
            <h3>Km por tipo</h3>
            <p>Cor = zona de intensidade (z1 leve → z5 máxima).</p>
          </div>
          {types.length ? (
            <ul className="rn-tbars">
              {types.map((x) => (
                <li key={x} style={{ '--z': zColor(x) }}>
                  <span className="rn-tbar-l"><b className="rn-abbr">{runMeta(x).abbr}</b>{x}</span>
                  <span className="rn-tbar-t"><i className="rn-tbar-fill" style={{ width: `${(s.types[x] / tmax) * 100}%` }} /></span>
                  <b className="rn-tbar-v">{fmt(s.types[x], 1)}</b>
                </li>
              ))}
            </ul>
          ) : <p className="tr-empty">Registre corridas para ver a distância por tipo.</p>}
        </div>
      </div>

      <div className="h-card rn-preds h-anim">
        <div className="tr-vol-head">
          <h3>Previsão de provas</h3>
          <p>{best
            ? <>Pela melhor corrida do mês (VDOT {fmt(s.best.v, 1)}): <b>{fmt(best.distance, 1)} km em {durStr(best.minutes)}</b> no dia {best.date.getDate()} {MON[best.date.getMonth()]} · fórmula de Riegel, estimado.</>
            : 'Registre uma corrida de 8 min ou mais para ver previsões.'}</p>
        </div>
        {preds.length > 0 && (
          <ul className="rn-pred-list">
            {preds.map((p) => <li key={p.l}><span>{p.l}</span><b>{durStr(p.t)}</b><em>{paceStr(p.t / p.d)}/km</em></li>)}
          </ul>
        )}
      </div>
    </section>
  )
}
