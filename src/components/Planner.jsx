import { useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useStore } from '../store'
import { DAYS, MONTHS, dow, monthWeeks, today, weekKey, ymd } from '../lib/dates'
import { GYM_TYPES, RUN_TYPES, fmt } from '../lib/calc'
import { MUSCLES } from '../lib/muscles'
import { uid } from '../lib/storage'
import { ExerciseForm, ExerciseThumb, VideoModal } from './Exercise'
import { Field, Icon, Modal, Toggle, ask, notify } from './ui'

const PALETTE = ['#d4ff3a', '#ff8a3d', '#6ee7ff', '#b693ff', '#ff4d6d', '#3dffb5', '#ffd23d']

function BlockForm({ area, initial, onSave, onClose }) {
  const [f, setF] = useState(initial || { name: '', type: area === 'gym' ? 'Hipertrofia' : 'Base', color: PALETTE[0] })
  return (
    <Modal open onClose={onClose} title={initial ? 'Editar bloco' : 'Novo bloco de treino'}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); if (f.name.trim()) onSave(f) }}>
        <Field label="Nome" span={2}><input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={area === 'gym' ? 'Ex.: Força — fase 2' : 'Ex.: Preparação 10K'} required /></Field>
        <Field label="Tipo" span={2}>
          {area === 'gym' ? (
            <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{GYM_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          ) : (
            <input value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} placeholder="Base, Construção, Polimento…" />
          )}
        </Field>
        <Field label="Cor" span={2}>
          <div className="swatches">{PALETTE.map((c) => <button type="button" key={c} className={f.color === c ? 'on' : ''} style={{ background: c }} onClick={() => setF({ ...f, color: c })} />)}</div>
        </Field>
        <div className="form-actions" style={{ gridColumn: 'span 2' }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary">Salvar</button>
        </div>
      </form>
    </Modal>
  )
}

function RunDayForm({ initial, onSave, onClose, title }) {
  const [f, setF] = useState({ type: initial.type || 'Base / Leve', distance: initial.distance || 5, pace: initial.pace || '', notes: initial.notes || '' })
  return (
    <Modal open onClose={onClose} title={title}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave({ ...f, rest: false, distance: +f.distance }) }}>
        <Field label="Tipo de corrida" span={2}><select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{RUN_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Distância (km)"><input type="number" min="0.5" step="0.1" value={f.distance} onChange={(e) => setF({ ...f, distance: e.target.value })} /></Field>
        <Field label="Pace alvo (min/km)" hint="Ex.: 5:30"><input value={f.pace} onChange={(e) => setF({ ...f, pace: e.target.value })} placeholder="5:30" /></Field>
        <Field label="Estrutura / observações" span={2}><textarea rows="2" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Ex.: 8 × 400 m forte, 200 m trote" /></Field>
        <div className="form-actions" style={{ gridColumn: 'span 2' }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn cyan">Salvar</button>
        </div>
      </form>
    </Modal>
  )
}

export default function Planner({ area }) {
  const { data, update } = useStore()
  const A = data[area]
  const t = today()
  const [sel, setSel] = useState(() => (A.weekAssign[weekKey(t)] || A.defaultBlock))
  const [blockForm, setBlockForm] = useState(null)
  const [exForm, setExForm] = useState(null) // {dayIdx, ex?}
  const [runForm, setRunForm] = useState(null)
  const [video, setVideo] = useState(null)
  const [month, setMonth] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const gridRef = useRef(null)
  const block = A.blocks.find((b) => b.id === sel) || A.blocks[0]

  useLayoutEffect(() => {
    const ctx = gsap.context(() => gsap.from('.plan-day', { y: 24, opacity: 0, duration: 0.6, ease: 'expo.out', stagger: 0.05, clearProps: 'all' }), gridRef)
    return () => ctx.revert()
  }, [sel])

  const upBlock = (fn) => update((d) => fn(d[area].blocks.find((b) => b.id === block.id), d))

  const saveBlock = (f) => {
    if (blockForm === 'new') {
      const nb = { id: uid(), ...f, days: Array.from({ length: 7 }, () => (area === 'gym' ? { rest: true, title: 'Descanso', exercises: [] } : { rest: true, type: '', distance: 0, pace: '', notes: '' })) }
      update((d) => { d[area].blocks.push(nb) })
      setSel(nb.id)
    } else upBlock((b) => Object.assign(b, f))
    setBlockForm(null)
  }
  const dupBlock = () => {
    const nb = { ...structuredClone(block), id: uid(), name: block.name + ' (cópia)' }
    nb.days.forEach((d) => d.exercises?.forEach((e) => (e.id = uid())))
    update((d) => { d[area].blocks.push(nb) })
    setSel(nb.id)
  }
  const delBlock = async () => {
    if (A.blocks.length < 2) return notify('Você precisa ter pelo menos um bloco.')
    if (!(await ask(`Excluir o bloco "${block.name}"? Os treinos já marcados como feitos continuam no histórico.`, { ok: 'Excluir' }))) return
    update((d) => {
      const a = d[area]
      a.blocks = a.blocks.filter((b) => b.id !== block.id)
      if (a.defaultBlock === block.id) a.defaultBlock = a.blocks[0].id
      for (const k of Object.keys(a.weekAssign)) if (a.weekAssign[k] === block.id) delete a.weekAssign[k]
    })
    setSel(A.blocks.find((b) => b.id !== block.id).id)
  }

  const weeks = monthWeeks(month.y, month.m)
  const shiftMonth = (n) => { const d = new Date(month.y, month.m + n, 1); setMonth({ y: d.getFullYear(), m: d.getMonth() }) }

  const saveEx = (ex) => {
    const { dayIdx } = exForm
    upBlock((b) => {
      const day = b.days[dayIdx]
      day.rest = false
      if (!day.title || day.title === 'Descanso') day.title = 'Treino'
      const i = day.exercises.findIndex((e) => e.id === ex.id)
      if (i >= 0) day.exercises[i] = ex
      else day.exercises.push(ex)
    })
    setExForm(null)
  }
  const moveEx = (dayIdx, i, dir) => upBlock((b) => {
    const arr = b.days[dayIdx].exercises
    const j = i + dir
    if (j < 0 || j >= arr.length) return
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  })

  const totalKm = area === 'run' ? block.days.reduce((a, d) => a + (d.rest ? 0 : +d.distance || 0), 0) : 0

  return (
    <div className="planner">
      <div className="block-tabs reveal">
        {A.blocks.map((b) => (
          <button key={b.id} className={'block-tab' + (b.id === block.id ? ' on' : '')} style={{ '--c': b.color }} onClick={() => setSel(b.id)}>
            <i />{b.name}
            {A.defaultBlock === b.id && <em>padrão</em>}
          </button>
        ))}
        <button className="block-tab add" onClick={() => setBlockForm('new')}><Icon name="plus" size={16} /> Novo bloco</button>
      </div>

      <div className="block-bar reveal">
        <div>
          <span className="eyebrow">{area === 'gym' ? `Bloco ${block.type}` : `Bloco de corrida · ${block.type}`}</span>
          <h2 style={{ '--c': block.color }}>{block.name}</h2>
          {area === 'run' && <span className="muted">{fmt(totalKm, 1)} km planejados por semana</span>}
        </div>
        <div className="row gap wrap">
          {A.defaultBlock !== block.id && <button className="btn ghost sm" onClick={() => update((d) => { d[area].defaultBlock = block.id })}>Tornar padrão</button>}
          <button className="btn ghost sm" onClick={() => setBlockForm(block)}><Icon name="edit" size={14} /> Editar</button>
          <button className="btn ghost sm" onClick={dupBlock}><Icon name="copy" size={14} /> Duplicar</button>
          <button className="btn ghost sm danger" onClick={delBlock}><Icon name="trash" size={14} /></button>
        </div>
      </div>

      <div className="weeks-strip reveal">
        <div className="weeks-head">
          <button className="icon-btn" onClick={() => shiftMonth(-1)}><Icon name="chevL" /></button>
          <span>Semanas de <b>{MONTHS[month.m]}</b></span>
          <button className="icon-btn" onClick={() => shiftMonth(1)}><Icon name="chev" /></button>
        </div>
        <div className="weeks">
          {weeks.map((w, i) => {
            const k = ymd(w[0])
            const val = A.weekAssign[k] || ''
            const eff = A.blocks.find((b) => b.id === (val || A.defaultBlock))
            return (
              <label key={k} className={'week-pill' + (k === weekKey(t) ? ' cur' : '')} style={{ '--c': eff?.color }}>
                <span>S{i + 1} · {w[0].getDate()}/{w[0].getMonth() + 1}–{w[6].getDate()}/{w[6].getMonth() + 1}</span>
                <select value={val} onChange={(e) => update((d) => { if (e.target.value) d[area].weekAssign[k] = e.target.value; else delete d[area].weekAssign[k] })}>
                  <option value="">Padrão ({A.blocks.find((b) => b.id === A.defaultBlock)?.name})</option>
                  {A.blocks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </label>
            )
          })}
        </div>
      </div>

      <div className="plan-grid" ref={gridRef}>
        {block.days.map((day, i) => {
          const isToday = dow(t) === i
          return (
            <div key={i} className={'plan-day' + (day.rest ? ' is-rest' : '') + (isToday ? ' is-today' : '')} style={{ '--c': block.color }}>
              <div className="plan-day-head">
                <span className="plan-dow">{DAYS[i]}{isToday && <em>hoje</em>}</span>
                <Toggle checked={day.rest} label="Descanso" onChange={(v) => upBlock((b) => { b.days[i].rest = v; if (area === 'gym' && v && !b.days[i].exercises.length) b.days[i].title = 'Descanso' })} />
              </div>
              {area === 'gym' ? (
                day.rest ? (
                  <div className="rest-big"><Icon name="moon" size={28} /><span>Dia de descanso</span></div>
                ) : (
                  <>
                    <input className="plan-title" value={day.title} onChange={(e) => upBlock((b) => { b.days[i].title = e.target.value })} placeholder="Ex.: Perna — quadríceps" />
                    <div className="plan-muscles">
                      {[...new Set(day.exercises.flatMap((e) => e.muscles))].map((m) => <span key={m}>{MUSCLES[m]?.label}</span>)}
                    </div>
                    <ul className="ex-list">
                      {day.exercises.map((ex, j) => (
                        <li key={ex.id} className="ex-item">
                          <ExerciseThumb ex={ex} onClick={() => setVideo(ex)} />
                          <div className="ex-info" onClick={() => setExForm({ dayIdx: i, ex })}>
                            <b>{ex.name}</b>
                            <span><em>{ex.sets} × {ex.reps}</em>{ex.machine && <> · {ex.machine}</>}</span>
                          </div>
                          <div className="ex-tools">
                            <button onClick={() => moveEx(i, j, -1)} title="Subir">↑</button>
                            <button onClick={() => moveEx(i, j, 1)} title="Descer">↓</button>
                            <button onClick={() => upBlock((b) => { b.days[i].exercises.splice(j, 1) })} title="Remover"><Icon name="trash" size={13} /></button>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <button className="add-ex" onClick={() => setExForm({ dayIdx: i })}><Icon name="plus" size={15} /> Adicionar exercício</button>
                  </>
                )
              ) : day.rest ? (
                <div className="rest-big"><Icon name="moon" size={28} /><span>Sem corrida</span><button className="linkish" onClick={() => setRunForm(i)}>Planejar corrida</button></div>
              ) : (
                <button className="run-plan" onClick={() => setRunForm(i)}>
                  <span className="run-type">{day.type}</span>
                  <span className="run-km"><b>{fmt(+day.distance, 1)}</b> km</span>
                  {day.pace && <span className="muted small">pace alvo {day.pace}/km</span>}
                  {day.notes && <span className="muted small">{day.notes}</span>}
                  <span className="edit-hint"><Icon name="edit" size={13} /> editar</span>
                </button>
              )}
            </div>
          )
        })}
      </div>

      {blockForm && <BlockForm area={area} initial={blockForm === 'new' ? null : { name: block.name, type: block.type, color: block.color }} onSave={saveBlock} onClose={() => setBlockForm(null)} />}
      {exForm && <ExerciseForm initial={exForm.ex} onSave={saveEx} onClose={() => setExForm(null)} />}
      {runForm != null && <RunDayForm title={`${DAYS[runForm]} · ${block.name}`} initial={block.days[runForm]} onSave={(f) => { upBlock((b) => { b.days[runForm] = f }); setRunForm(null) }} onClose={() => setRunForm(null)} />}
      {video && <VideoModal ex={video} onClose={() => setVideo(null)} />}
    </div>
  )
}
