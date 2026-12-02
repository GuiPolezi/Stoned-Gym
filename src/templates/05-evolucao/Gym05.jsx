import { useLayoutEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { DayActions } from '../../components/DayPanel'
import { GymStats } from '../../components/Stats'
import { ExerciseForm, ExerciseThumb, VideoModal } from '../../components/Exercise'
import { Field, Icon, Modal, Toggle, ask, notify } from '../../components/ui'
import { DAYS, MONTHS, dow, monthWeeks, today, weekKey, ymd } from '../../lib/dates'
import { GYM_TYPES } from '../../lib/calc'
import { MUSCLES } from '../../lib/muscles'
import { uid } from '../../lib/storage'
import { Flip, gsap } from '../shared/motion'

/*
 * Treinos (musculação) do T05: as mesmas ações do Planner atual, reorganizadas em seções
 * empilhadas (hoje → blocos → semanas → dias → ganhos). Os dias viram linhas expansíveis em vez
 * de 7 cards lado a lado; reordenar exercícios anima com Flip (só transform).
 */

const PALETTE = ['#d4ff3a', '#ff8a3d', '#6ee7ff', '#b693ff', '#ff4d6d', '#3dffb5', '#ffd23d']

function BlockForm({ initial, onSave, onClose }) {
  const [f, setF] = useState(initial || { name: '', type: 'Hipertrofia', color: PALETTE[0] })
  return (
    <Modal open onClose={onClose} title={initial ? 'Editar bloco' : 'Novo bloco de treino'}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); if (f.name.trim()) onSave({ ...f, name: f.name.trim() }) }}>
        <Field label="Nome" span={2}><input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex.: Força — fase 2" required /></Field>
        <Field label="Tipo" span={2}>
          <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{GYM_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        </Field>
        <Field label="Cor" span={2}>
          <div className="swatches" role="radiogroup" aria-label="Cor do bloco">
            {PALETTE.map((c) => <button type="button" key={c} role="radio" aria-checked={f.color === c} aria-label={'Cor ' + c} className={f.color === c ? 'on' : ''} style={{ background: c }} onClick={() => setF({ ...f, color: c })} />)}
          </div>
        </Field>
        <div className="form-actions" style={{ gridColumn: 'span 2' }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary">Salvar</button>
        </div>
      </form>
    </Modal>
  )
}

/** Abas dos blocos: setas ←/→ trocam (roving tabindex); o indicador desliza só com transform. */
function BlockTabs({ blocks, sel, defaultId, onSel, onNew, reduce }) {
  const list = useRef(null)
  const bar = useRef(null)
  const names = blocks.map((b) => b.name).join('|') // renomear muda a largura da aba
  useLayoutEffect(() => {
    const b = bar.current
    if (!b) return undefined
    let tw = null
    const place = (dur) => {
      const tab = list.current?.querySelector('[aria-selected="true"]')
      if (!tab) return
      tw?.kill()
      tw = gsap.to(b, { x: tab.offsetLeft, y: tab.offsetTop + tab.offsetHeight - 2, scaleX: tab.offsetWidth / 100, opacity: 1, duration: dur, ease: 't5-move' })
    }
    place(reduce || !b.dataset.ready ? 0 : 0.24)
    b.dataset.ready = '1'
    const onResize = () => place(0)
    window.addEventListener('resize', onResize)
    return () => { tw?.kill(); window.removeEventListener('resize', onResize) }
  }, [sel, names, reduce])
  const onKey = (e, i) => {
    const L = blocks.length
    const to = { ArrowRight: (i + 1) % L, ArrowLeft: (i - 1 + L) % L, Home: 0, End: L - 1 }[e.key]
    if (to == null) return
    e.preventDefault()
    const next = blocks[to]
    onSel(next.id)
    requestAnimationFrame(() => list.current?.querySelector(`[data-id="${next.id}"]`)?.focus())
  }
  return (
    <div className="t5-tabs-wrap">
      <div className="t5-tabs" role="tablist" aria-label="Blocos da rotina" ref={list}>
        {blocks.map((b, i) => (
          <button
            key={b.id} type="button" role="tab" data-id={b.id} id={'t5-tab-' + b.id}
            aria-selected={b.id === sel} aria-controls="t5-block-panel" tabIndex={b.id === sel ? 0 : -1}
            className="t5-tab" style={{ '--c': b.color }} onClick={() => onSel(b.id)} onKeyDown={(e) => onKey(e, i)}
          >
            <i className="t5-dot" aria-hidden="true" />{b.name}
            {defaultId === b.id && <em>padrão</em>}
          </button>
        ))}
        <span className="t5-tab-ind" ref={bar} aria-hidden="true" />
      </div>
      <button type="button" className="btn ghost sm" onClick={onNew}><Icon name="plus" size={14} /> Novo bloco</button>
    </div>
  )
}

function Weeks({ A, update }) {
  const t = today()
  const [month, setMonth] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const weeks = monthWeeks(month.y, month.m)
  const shift = (n) => { const d = new Date(month.y, month.m + n, 1); setMonth({ y: d.getFullYear(), m: d.getMonth() }) }
  const def = A.blocks.find((b) => b.id === A.defaultBlock)
  return (
    <>
      <div className="t5-block-head">
        <h2 id="t5-weeks-h">Semanas de {MONTHS[month.m].toLowerCase()}</h2>
        <div className="t5-pager">
          <button type="button" className="t5-iconbtn" onClick={() => shift(-1)} aria-label="Mês anterior"><Icon name="chevL" size={16} /></button>
          <button type="button" className="t5-iconbtn" onClick={() => shift(1)} aria-label="Próximo mês"><Icon name="chev" size={16} /></button>
        </div>
      </div>
      <ol className="t5-weeks">
        {weeks.map((w, i) => {
          const k = ymd(w[0])
          const val = A.weekAssign[k] || ''
          const eff = A.blocks.find((b) => b.id === (val || A.defaultBlock))
          const cur = k === weekKey(t)
          return (
            <li key={k} className={'t5-week-row' + (cur ? ' is-cur' : '')} style={{ '--c': eff?.color }}>
              <span className="t5-week-k">S{i + 1}{cur && <em>agora</em>}</span>
              <span className="t5-week-d">{w[0].getDate()}/{w[0].getMonth() + 1} – {w[6].getDate()}/{w[6].getMonth() + 1}</span>
              <label className="t5-week-sel">
                <span className="t5-sr">Bloco da semana {i + 1}</span>
                <select value={val} onChange={(e) => { const v = e.target.value; update((d) => { if (v) d.gym.weekAssign[k] = v; else delete d.gym.weekAssign[k] }) }}>
                  <option value="">Padrão ({def?.name})</option>
                  {A.blocks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </label>
            </li>
          )
        })}
      </ol>
    </>
  )
}

function DayRow({ day, i, block, open, onToggle, upBlock, onEdit, onAdd, onVideo, onMove }) {
  const isToday = dow(today()) === i
  const muscles = [...new Set(day.exercises.flatMap((e) => e.muscles))]
  const id = `t5-day-${i}`
  return (
    <li className={'t5-day' + (day.rest ? ' is-rest' : '') + (isToday ? ' is-today' : '') + (open ? ' is-open' : '')} style={{ '--c': block.color }}>
      <div className="t5-day-head">
        <button type="button" className="t5-day-btn" aria-expanded={open} aria-controls={id} onClick={onToggle}>
          <span className="t5-day-dow">{DAYS[i]}{isToday && <em>hoje</em>}</span>
          <span className="t5-day-title">{day.rest ? 'Descanso' : day.title || 'Treino'}</span>
          <span className="t5-day-meta">{day.rest ? '—' : `${day.exercises.length} ${day.exercises.length === 1 ? 'exercício' : 'exercícios'}${muscles.length ? ' · ' + muscles.map((m) => MUSCLES[m]?.label).join(', ') : ''}`}</span>
          <Icon name="chev" size={16} className="t5-caret" />
        </button>
        <Toggle checked={day.rest} label="Descanso" onChange={(v) => upBlock((b) => { b.days[i].rest = v; if (v && !b.days[i].exercises.length) b.days[i].title = 'Descanso' })} />
      </div>
      {open && (
        <div className="t5-day-body" id={id}>
          {day.rest ? (
            <p className="t5-muted">Dia de descanso. Desligue “Descanso” para planejar um treino.</p>
          ) : (
            <>
              <label className="t5-field">
                <span>Nome do treino</span>
                <input value={day.title} onChange={(e) => { const v = e.target.value; upBlock((b) => { b.days[i].title = v }) }} placeholder="Ex.: Perna — quadríceps" />
              </label>
              <ul className="t5-ex">
                {day.exercises.map((ex, j) => (
                  <li key={ex.id} className="t5-ex-item" data-flip-id={ex.id}>
                    <ExerciseThumb ex={ex} onClick={() => onVideo(ex)} />
                    <button type="button" className="t5-ex-info" onClick={() => onEdit(ex)} aria-label={`Editar ${ex.name}`}>
                      <b>{ex.name}</b>
                      <span><span className="t5-num">{ex.sets} × {ex.reps}</span>{ex.machine && <> · {ex.machine}</>}</span>
                    </button>
                    <div className="t5-ex-tools">
                      <button type="button" className="t5-iconbtn" disabled={j === 0} onClick={() => onMove(j, -1)} aria-label={`Subir ${ex.name}`}><Icon name="chev" size={14} style={{ transform: 'rotate(-90deg)' }} /></button>
                      <button type="button" className="t5-iconbtn" disabled={j === day.exercises.length - 1} onClick={() => onMove(j, 1)} aria-label={`Descer ${ex.name}`}><Icon name="chev" size={14} style={{ transform: 'rotate(90deg)' }} /></button>
                      <button type="button" className="t5-iconbtn" onClick={() => upBlock((b) => { b.days[i].exercises.splice(j, 1) })} aria-label={`Remover ${ex.name}`}><Icon name="trash" size={14} /></button>
                    </div>
                  </li>
                ))}
              </ul>
              <button type="button" className="t5-add" onClick={onAdd}><Icon name="plus" size={15} /> Adicionar exercício</button>
            </>
          )}
        </div>
      )}
    </li>
  )
}

export default function Gym05({ reduce, block: selId, setBlock }) {
  const { data, update } = useStore()
  const A = data.gym
  const t = today()
  const block = A.blocks.find((b) => b.id === selId) || A.blocks[0]
  const [openDay, setOpenDay] = useState(() => dow(t))
  const [blockForm, setBlockForm] = useState(null)
  const [exForm, setExForm] = useState(null) // { dayIdx, ex? }
  const [video, setVideo] = useState(null)
  const daysRef = useRef(null)
  const flip = useRef(null)

  // reordenar: estado capturado antes do update, animado depois do render
  useLayoutEffect(() => {
    if (!flip.current) return
    const state = flip.current
    flip.current = null
    if (!reduce) Flip.from(state, { duration: 0.24, ease: 't5-move', targets: daysRef.current?.querySelectorAll('.t5-ex-item') })
  })

  const upBlock = (fn) => update((d) => fn(d.gym.blocks.find((b) => b.id === block.id), d))

  const saveBlock = (f) => {
    if (blockForm === 'new') {
      const nb = { id: uid(), ...f, days: Array.from({ length: 7 }, () => ({ rest: true, title: 'Descanso', exercises: [] })) }
      update((d) => { d.gym.blocks.push(nb) })
      setBlock(nb.id)
    } else upBlock((b) => Object.assign(b, f))
    setBlockForm(null)
  }
  const dupBlock = () => {
    const nb = { ...structuredClone(block), id: uid(), name: block.name + ' (cópia)' }
    nb.days.forEach((d) => d.exercises?.forEach((e) => (e.id = uid())))
    update((d) => { d.gym.blocks.push(nb) })
    setBlock(nb.id)
  }
  const delBlock = async () => {
    if (A.blocks.length < 2) return notify('Você precisa ter pelo menos um bloco.')
    if (!(await ask(`Excluir o bloco "${block.name}"? Os treinos já marcados como feitos continuam no histórico.`, { ok: 'Excluir' }))) return
    update((d) => {
      const a = d.gym
      a.blocks = a.blocks.filter((b) => b.id !== block.id)
      if (a.defaultBlock === block.id) a.defaultBlock = a.blocks[0].id
      for (const k of Object.keys(a.weekAssign)) if (a.weekAssign[k] === block.id) delete a.weekAssign[k]
    })
    setBlock(A.blocks.find((b) => b.id !== block.id).id)
  }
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
  const moveEx = (dayIdx, i, dir) => {
    const arr = block.days[dayIdx].exercises
    const j = i + dir
    if (j < 0 || j >= arr.length) return
    flip.current = Flip.getState(daysRef.current?.querySelectorAll('.t5-ex-item'))
    upBlock((b) => { const a = b.days[dayIdx].exercises; [a[i], a[j]] = [a[j], a[i]] })
  }

  const trained = block.days.filter((d) => !d.rest && d.exercises.length).length

  return (
    <div className="t5-page">
      <header className="t5-head">
        <div>
          <p className="t5-date">Treinos · musculação</p>
          <h1 className="t5-h1">Sua rotina da semana.</h1>
        </div>
        <p className="t5-week" style={{ '--c': block.color }}>
          <span className="t5-week-n">{trained}×</span>
          <span>treinos por semana no bloco<br /><b>{block.name}</b></span>
        </p>
      </header>

      <section className="t5-block" data-section="today" tabIndex={-1} aria-labelledby="t5-gtoday-h">
        <div className="t5-block-head"><h2 id="t5-gtoday-h">Treino de hoje</h2></div>
        <DayActions date={t} />
      </section>

      <section className="t5-block" data-section="blocks" tabIndex={-1} aria-labelledby="t5-blocks-h">
        <div className="t5-block-head"><h2 id="t5-blocks-h">Blocos</h2></div>
        <BlockTabs blocks={A.blocks} sel={block.id} defaultId={A.defaultBlock} onSel={setBlock} onNew={() => setBlockForm('new')} reduce={reduce} />
        <div className="t5-block-bar" id="t5-block-panel" role="tabpanel" aria-labelledby={'t5-tab-' + block.id} style={{ '--c': block.color }}>
          <div>
            <span className="t5-muted">{block.type !== block.name ? `Bloco ${block.type}` : 'Bloco selecionado'}{A.defaultBlock === block.id ? ' · padrão' : ''}</span>
            <h3>{block.name}</h3>
          </div>
          <div className="t5-actions">
            {A.defaultBlock !== block.id && <button type="button" className="btn ghost sm" onClick={() => update((d) => { d.gym.defaultBlock = block.id })}>Tornar padrão</button>}
            <button type="button" className="btn ghost sm" onClick={() => setBlockForm(block)}><Icon name="edit" size={14} /> Editar</button>
            <button type="button" className="btn ghost sm" onClick={dupBlock}><Icon name="copy" size={14} /> Duplicar</button>
            <button type="button" className="btn ghost sm danger" onClick={delBlock} aria-label={`Excluir o bloco ${block.name}`}><Icon name="trash" size={14} /></button>
          </div>
        </div>
      </section>

      <section className="t5-block" data-section="weeks" tabIndex={-1} aria-labelledby="t5-weeks-h">
        <Weeks A={A} update={update} />
      </section>

      <section className="t5-block" data-section="days" tabIndex={-1} aria-labelledby="t5-days-h" ref={daysRef}>
        <div className="t5-block-head">
          <h2 id="t5-days-h">Dias da semana</h2>
          <span className="t5-muted">Bloco {block.name}</span>
        </div>
        <ol className="t5-days">
          {block.days.map((day, i) => (
            <DayRow
              key={i} day={day} i={i} block={block} open={openDay === i}
              onToggle={() => setOpenDay(openDay === i ? null : i)} upBlock={upBlock}
              onEdit={(ex) => setExForm({ dayIdx: i, ex })} onAdd={() => setExForm({ dayIdx: i })}
              onVideo={setVideo} onMove={(j, dir) => moveEx(i, j, dir)}
            />
          ))}
        </ol>
      </section>

      <section className="t5-block t5-gains" data-section="gains" tabIndex={-1} aria-label="Ganhos do mês">
        <GymStats data={data} y={t.getFullYear()} m={t.getMonth()} />
      </section>

      {blockForm && <BlockForm initial={blockForm === 'new' ? null : { name: block.name, type: block.type, color: block.color }} onSave={saveBlock} onClose={() => setBlockForm(null)} />}
      {exForm && <ExerciseForm initial={exForm.ex} onSave={saveEx} onClose={() => setExForm(null)} />}
      {video && <VideoModal ex={video} onClose={() => setVideo(null)} />}
    </div>
  )
}
