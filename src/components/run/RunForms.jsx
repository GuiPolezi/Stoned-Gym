import { useState } from 'react'
import { useStore } from '../../store'
import { fmtDate } from '../../lib/dates'
import { durStr, fmt, paceStr, parseDuration, parsePace, runKcal, vdot } from '../../lib/calc'
import { suggestedMinutes } from '../../lib/model'
import { Icon, Modal } from '../ui'
import { RUN_ORDER, paceOk, parseKm, runLoad, runMeta, runRecovery } from './shared'

/** Tipo de corrida em cartões (sigla na cor da zona; `info` = linha de baixo). */
function TypePicker({ value, onChange, id, info }) {
  return (
    <div className="rn-types" role="radiogroup" aria-labelledby={id}>
      {RUN_ORDER.map((t) => {
        const m = runMeta(t)
        return (
          <button key={t} type="button" role="radio" aria-checked={value === t} className={'pf-choice rn-tpick' + (value === t ? ' on' : '')} style={{ '--z': `var(--pf-z${m.z})` }} onClick={() => onChange(t)}>
            <span className="rn-tpick-h"><b className="rn-abbr">{m.abbr}</b><span>{t}</span></span>
            <span className="rn-tpick-i">{info(t, m)}</span>
          </button>
        )
      })}
    </div>
  )
}

const kmStr = (v) => (v === '' || v == null ? '' : String(v).replace('.', ','))

/** Dia do plano de corrida: tipo, distância, pace alvo e estrutura. `onRest` = "Tornar descanso". */
export function RunDayForm({ initial, dayLabel, onSave, onClose, onRest }) {
  const { data } = useStore()
  const [f, setF] = useState(() => ({
    type: initial?.type || 'Base / Leve',
    distance: kmStr(+initial?.distance > 0 ? initial.distance : 5),
    pace: initial?.pace || '',
    notes: initial?.notes || '',
  }))
  const [err, setErr] = useState(false)
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const km = parseKm(f.distance)
  const kmBad = !(km > 0 && km <= 300)
  const paceBad = !paceOk(f.pace)
  const min = !kmBad ? suggestedMinutes({ distance: km, pace: paceBad ? '' : f.pace }) : null
  const kcal = min ? runKcal(+data.profile.weight, km, min) : 0

  const submit = (e) => {
    e.preventDefault()
    if (kmBad || paceBad) { setErr(true); document.getElementById(kmBad ? 'rn-d-km' : 'rn-d-pace')?.focus(); return }
    onSave({ rest: false, type: f.type, distance: Math.round(km * 100) / 100, pace: f.pace.trim(), notes: f.notes.trim() })
  }

  return (
    <Modal open onClose={onClose} title={'Corrida' + (dayLabel ? ' · ' + dayLabel : '')}>
      <form className="rn-form" onSubmit={submit} noValidate>
        <div className="pf-fields">
          <div className="pf-field pf-span">
            <span className="pf-label" id="rn-d-type">Tipo de corrida</span>
            <TypePicker id="rn-d-type" value={f.type} onChange={(t) => set('type', t)}
              info={(t, m) => <>zona {m.z} · carga ×{fmt(runLoad(t), 1)} · recup. ~{runRecovery(t)} h</>} />
          </div>
          <div className={'pf-field' + (err && kmBad ? ' is-invalid' : '')}>
            <label className="pf-label" htmlFor="rn-d-km">Distância <i className="pf-req-tag">obrigatório</i></label>
            <div className="pf-input has-unit">
              <input id="rn-d-km" type="text" inputMode="decimal" autoComplete="off" enterKeyHint="next" value={f.distance}
                onChange={(e) => set('distance', e.target.value.replace(/[^\d.,]/g, '').slice(0, 6))} aria-invalid={err && kmBad} />
              <span className="pf-unit" aria-hidden="true">km</span>
            </div>
            {err && kmBad ? <span className="pf-hint pf-err">Informe a distância (ex.: 5 ou 7,5)</span> : <span className="pf-hint">Aceita vírgula: 7,5</span>}
          </div>
          <div className={'pf-field' + (err && paceBad ? ' is-invalid' : '')}>
            <label className="pf-label" htmlFor="rn-d-pace">Pace alvo <span className="tr-opt">opcional</span></label>
            <div className="pf-input has-unit">
              <input id="rn-d-pace" type="text" inputMode="numeric" autoComplete="off" enterKeyHint="next" placeholder="5:40" value={f.pace}
                onChange={(e) => set('pace', e.target.value.replace(/[^\d:]/g, '').slice(0, 5))} aria-invalid={err && paceBad} />
              <span className="pf-unit" aria-hidden="true">/km</span>
            </div>
            {err && paceBad ? <span className="pf-hint pf-err">Use minutos:segundos, ex.: 5:40</span> : <span className="pf-hint">minutos:segundos por km</span>}
          </div>
          <div className="pf-field pf-span">
            <label className="pf-label" htmlFor="rn-d-notes">Estrutura <span className="tr-opt">opcional</span></label>
            <textarea id="rn-d-notes" className="tr-ta" rows="2" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Ex.: 2 km aquecimento + 6 × 800 m forte / 400 m trote + 1 km solto" />
          </div>
        </div>
        <p className="rn-prev" aria-live="polite">
          <span>Duração <b>~{min ? durStr(min) : '—'}</b></span>
          <span className="dot">Gasto <b>~{kcal ? fmt(kcal) : '—'} kcal</b></span>
          {!f.pace && <span className="dot">sem alvo: conta 6:12/km</span>}
        </p>
        <div className="dt-form-actions">
          {onRest && <button type="button" className="dt-link" onClick={onRest}><Icon name="moon" size={14} /> Tornar descanso</button>}
          <button type="button" className="dt-link dt-cancel" onClick={onClose}>Cancelar</button>
          <button type="submit" className="tbtn rn-save"><Icon name="check" size={16} /> Salvar</button>
        </div>
      </form>
    </Modal>
  )
}

/**
 * Registro de uma corrida (planejada ou extra): tipo, distância, tempo (min, mm:ss ou h:mm:ss) e FC média,
 * com prévia de pace, kcal e VDOT. Usado pela Corrida, pela Início e pelo DayActions. `onRemove` = "Excluir registro".
 */
export function RunLogForm({ date, plan, existing, onSave, onClose, onRemove }) {
  const { data } = useStore()
  const [f, setF] = useState(() => ({
    type: existing?.type || plan?.type || 'Base / Leve',
    distance: kmStr(existing?.distance ?? (+plan?.distance > 0 ? plan.distance : 5)),
    time: existing ? durStr(existing.minutes) : String(suggestedMinutes(plan) || 30),
    avgHR: existing?.avgHR ? String(existing.avgHR) : '',
  }))
  const [err, setErr] = useState(false)
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const km = parseKm(f.distance)
  const kmBad = !(km > 0 && km <= 300)
  // "1h05" (como o durStr mostra) também vale
  const minutes = parseDuration(String(f.time).trim().replace(/^(\d+)h(\d{1,2})$/, '$1:$2:00'))
  const timeBad = !(minutes > 0 && minutes < 24 * 60)
  const hr = f.avgHR === '' ? null : +f.avgHR
  const hrBad = hr != null && !(hr >= 60 && hr <= 230)
  const pace = !kmBad && !timeBad ? minutes / km : null
  const kcal = pace ? runKcal(+data.profile.weight, km, minutes) : 0
  const v = pace ? vdot(km, minutes) : null
  const target = parsePace(plan?.pace)

  const submit = (e) => {
    e.preventDefault()
    if (kmBad || timeBad || hrBad) { setErr(true); document.getElementById(kmBad ? 'rn-l-km' : timeBad ? 'rn-l-time' : 'rn-l-hr')?.focus(); return }
    onSave({ type: f.type, distance: Math.round(km * 100) / 100, minutes, avgHR: hr })
  }

  return (
    <Modal open onClose={onClose} title={`Corrida · ${fmtDate(date)}`}>
      <form className="rn-form" onSubmit={submit} noValidate>
        <div className="pf-fields">
          <div className="pf-field pf-span">
            <span className="pf-label" id="rn-l-type">Tipo</span>
            <TypePicker id="rn-l-type" value={f.type} onChange={(t) => set('type', t)} info={(t, m) => <>zona {m.z}{plan?.type === t ? ' · planejado' : ''}</>} />
          </div>
          <div className={'pf-field' + (err && kmBad ? ' is-invalid' : '')}>
            <label className="pf-label" htmlFor="rn-l-km">Distância</label>
            <div className="pf-input has-unit">
              <input id="rn-l-km" type="text" inputMode="decimal" autoComplete="off" enterKeyHint="next" autoFocus={!existing} value={f.distance}
                onChange={(e) => set('distance', e.target.value.replace(/[^\d.,]/g, '').slice(0, 6))} aria-invalid={err && kmBad} />
              <span className="pf-unit" aria-hidden="true">km</span>
            </div>
            {err && kmBad ? <span className="pf-hint pf-err">Informe a distância (ex.: 7,5)</span> : plan && +plan.distance > 0 && <span className="pf-hint">Planejado: {fmt(+plan.distance, 1)} km</span>}
          </div>
          <div className={'pf-field' + (err && timeBad ? ' is-invalid' : '')}>
            <label className="pf-label" htmlFor="rn-l-time">Tempo</label>
            <div className="pf-input"><input id="rn-l-time" type="text" inputMode="numeric" autoComplete="off" enterKeyHint="next" value={f.time}
              onChange={(e) => set('time', e.target.value.replace(/[^\d:h]/g, '').slice(0, 8))} aria-invalid={err && timeBad} /></div>
            {err && timeBad ? <span className="pf-hint pf-err">Ex.: 42 (min), 42:30 ou 1:05:00</span> : <span className="pf-hint">Minutos, mm:ss ou h:mm:ss</span>}
          </div>
          <div className={'pf-field pf-span' + (err && hrBad ? ' is-invalid' : '')}>
            <label className="pf-label" htmlFor="rn-l-hr">FC média <span className="tr-opt">opcional</span></label>
            <div className="pf-input has-unit">
              <input id="rn-l-hr" type="text" inputMode="numeric" autoComplete="off" enterKeyHint="done" placeholder="150" value={f.avgHR}
                onChange={(e) => set('avgHR', e.target.value.replace(/\D/g, '').slice(0, 3))} aria-invalid={err && hrBad} />
              <span className="pf-unit" aria-hidden="true">bpm</span>
            </div>
            {err && hrBad && <span className="pf-hint pf-err">Entre 60 e 230 bpm</span>}
          </div>
        </div>
        <dl className="rn-calc" aria-live="polite">
          <div><dt>Pace</dt><dd>{paceStr(pace)}<small>/km</small></dd>{target && pace && <em>{pace <= target ? `${paceStr(target - pace)} mais rápido que o alvo` : `${paceStr(pace - target)} mais lento que o alvo`}</em>}</div>
          <div><dt>Gasto</dt><dd>{kcal ? fmt(kcal) : '—'}<small> kcal</small></dd><em>ACSM, estimado</em></div>
          <div><dt>VO₂ (VDOT)</dt><dd>{v ? fmt(v, 1) : '—'}</dd><em>{v ? 'Daniels, estimado' : 'corridas ≥ 8 min'}</em></div>
        </dl>
        <div className="dt-form-actions">
          {onRemove && existing && <button type="button" className="dt-link danger" onClick={onRemove}><Icon name="trash" size={14} /> Excluir registro</button>}
          <button type="button" className="dt-link dt-cancel" onClick={onClose}>Cancelar</button>
          <button type="submit" className="tbtn rn-save"><Icon name="check" size={16} /> Salvar corrida</button>
        </div>
      </form>
    </Modal>
  )
}
