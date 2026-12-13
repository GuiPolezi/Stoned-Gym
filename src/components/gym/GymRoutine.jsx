import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useStore } from '../../store'
import { DAYS, DAYS_SHORT, addDays, dow, mondayOf, today, ymd } from '../../lib/dates'
import { blockFor } from '../../lib/model'
import { GYM_MET, fmt } from '../../lib/calc'
import { MUSCLES, RECOVERY_H } from '../../lib/muscles'
import { uid } from '../../lib/storage'
import { ExerciseThumb, VideoModal } from '../Exercise'
import { Icon, Title, Toggle, ask, notify } from '../ui'
import { BlockForm, GymExerciseForm } from './GymForms'
import { blockSummary, dayMuscles, daySets, plural, reduced, useDismiss, useIndicator } from './shared'

/** Rotina: abas de blocos, barra do bloco e a semana em agenda (≤860px: um dia por vez com chips). */
export default function GymRoutine() {
  const { data, update } = useStore()
  const G = data.gym
  const t = today()
  const curId = blockFor(G, t)?.id
  const [sel, setSel] = useState(curId)
  const block = G.blocks.find((b) => b.id === sel) || G.blocks[0]
  const [active, setActive] = useState(dow(t))
  const [blockForm, setBlockForm] = useState(null) // 'new' | bloco
  const [exForm, setExForm] = useState(null) // { dayIdx, ex?, n }
  const [video, setVideo] = useState(null)
  const [menu, setMenu] = useState(false)
  const closeMenu = useCallback(() => setMenu(false), [])
  useDismiss(menu, '.tr-bmenu', closeMenu)

  const tabs = useRef(null)
  const tabInd = useRef(null)
  const chips = useRef(null)
  const chipInd = useRef(null)
  const week = useRef(null)
  useIndicator(tabs, tabInd, block.id)
  useIndicator(chips, chipInd, active)

  const monday = mondayOf(t)
  const isCur = block.id === curId // a semana atual usa este bloco: dá para mostrar o que já foi feito
  const sum = blockSummary(block)

  const upBlock = (fn) => update((d) => { const b = d.gym.blocks.find((x) => x.id === block.id); if (b) fn(b, d) })
  const upDay = (i, fn) => upBlock((b) => fn(b.days[i]))

  /* ---------- blocos ---------- */
  const saveBlock = (f) => {
    if (blockForm === 'new') {
      const nb = { id: uid(), ...f, days: Array.from({ length: 7 }, () => ({ rest: true, title: 'Descanso', exercises: [] })) }
      update((d) => { d.gym.blocks.push(nb) })
      setSel(nb.id)
    } else upBlock((b) => Object.assign(b, f))
    setBlockForm(null)
  }
  const dupBlock = () => {
    setMenu(false)
    const nb = { ...structuredClone(block), id: uid(), name: block.name + ' (cópia)' }
    nb.days.forEach((d) => d.exercises?.forEach((e) => (e.id = uid())))
    update((d) => { d.gym.blocks.push(nb) })
    setSel(nb.id)
  }
  const delBlock = async () => {
    setMenu(false)
    if (G.blocks.length < 2) { notify('Você precisa ter pelo menos um bloco.'); return false }
    if (!(await ask(`Excluir o bloco "${block.name}"? Os treinos já marcados como feitos continuam no histórico.`, { ok: 'Excluir', title: 'Excluir bloco', danger: true }))) return false
    const next = G.blocks.find((b) => b.id !== block.id).id
    update((d) => {
      const a = d.gym
      a.blocks = a.blocks.filter((b) => b.id !== block.id)
      if (a.defaultBlock === block.id) a.defaultBlock = a.blocks[0].id
      for (const k of Object.keys(a.weekAssign)) if (a.weekAssign[k] === block.id) delete a.weekAssign[k]
    })
    setSel(next)
    return true
  }
  const makeDefault = () => { setMenu(false); update((d) => { d.gym.defaultBlock = block.id }) }
  const editBlock = () => { setMenu(false); setBlockForm(block) }

  /* ---------- exercícios ---------- */
  const saveEx = (ex, again) => {
    const { dayIdx } = exForm
    upDay(dayIdx, (day) => {
      day.rest = false
      if (!day.title || day.title === 'Descanso') day.title = 'Treino'
      const i = day.exercises.findIndex((e) => e.id === ex.id)
      if (i >= 0) day.exercises[i] = ex
      else day.exercises.push(ex)
    })
    setExForm(again ? { dayIdx, n: (exForm.n || 0) + 1 } : null)
  }
  const moveEx = (i, j, dir) => upDay(i, (day) => {
    const k = j + dir
    if (k < 0 || k >= day.exercises.length) return
    ;[day.exercises[j], day.exercises[k]] = [day.exercises[k], day.exercises[j]]
  })
  const confirmRemove = (i, ex) => ask(`Remover "${ex.name}" de ${DAYS[i].toLowerCase()}?`, { ok: 'Remover', title: 'Remover exercício', danger: true })
  const removeEx = (i, id) => upDay(i, (day) => { day.exercises = day.exercises.filter((e) => e.id !== id) })
  const setRest = (i, v) => upDay(i, (day) => {
    day.rest = v
    if (v && !day.exercises.length) day.title = 'Descanso'
    if (!v && (!day.title || day.title === 'Descanso')) day.title = 'Treino'
  })

  /* ---------- animações ---------- */
  // trocar de bloco: barra e dias entram (y 12, stagger .04)
  const first = useRef(true)
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return }
    if (reduced() || !week.current) return
    const ctx = gsap.context(() => {
      gsap.from('.tr-day', { y: 12, opacity: 0, duration: 0.5, ease: 'expo.out', stagger: 0.04, clearProps: 'opacity,transform' })
    }, week)
    gsap.from('.tr-blockbar > *', { y: 12, opacity: 0, duration: 0.5, ease: 'expo.out', stagger: 0.04, clearProps: 'opacity,transform' })
    return () => ctx.revert()
  }, [block.id])
  // trocar de dia (celular): o cartão do dia entra
  const firstDay = useRef(true)
  useLayoutEffect(() => {
    if (firstDay.current) { firstDay.current = false; return }
    if (reduced() || !week.current) return
    const el = week.current.querySelector('.tr-day.is-active')
    if (!el || getComputedStyle(chips.current).display === 'none') return
    const ctx = gsap.context(() => {
      gsap.from(el.querySelectorAll('.tr-rail > *, .tr-ex, .tr-rest-line'), { y: 12, opacity: 0, duration: 0.45, ease: 'expo.out', stagger: 0.04, clearProps: 'opacity,transform' })
    }, week)
    return () => ctx.revert()
  }, [active])

  const pickDay = (i) => {
    setActive(i)
    // faixa grudada: traz o começo do dia para logo abaixo dela
    const bar = chips.current?.getBoundingClientRect()
    const top = week.current?.getBoundingClientRect().top
    if (bar && top != null && top < bar.bottom) window.scrollBy({ top: top - bar.bottom - 12, behavior: reduced() ? 'auto' : 'smooth' })
  }
  const tabKey = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!d) return
    e.preventDefault()
    const i = G.blocks.findIndex((b) => b.id === block.id)
    const n = G.blocks[(i + d + G.blocks.length) % G.blocks.length]
    setSel(n.id)
    tabs.current.querySelector(`[data-key="${CSS.escape(n.id)}"]`)?.focus()
  }

  const isDefault = G.defaultBlock === block.id
  const acts = (
    <>
      {!isDefault && <button type="button" role="menuitem" onClick={makeDefault}><Icon name="target" size={15} /><span>Tornar padrão</span></button>}
      <button type="button" role="menuitem" onClick={editBlock}><Icon name="edit" size={15} /><span>Editar</span></button>
      <button type="button" role="menuitem" onClick={dupBlock}><Icon name="copy" size={15} /><span>Duplicar</span></button>
      <button type="button" role="menuitem" className="del" onClick={delBlock}><Icon name="trash" size={15} /><span>Excluir</span></button>
    </>
  )

  return (
    <section className="h-sec tr-routine">
      <Title>Rotina</Title>
      <p className="pf-sec-sub h-sub">Cada bloco é uma semana-modelo. Em <b>Semanas do mês</b> você escolhe qual vale em cada semana.</p>

      <div className="tr-tabbar h-anim">
        <div className="tr-tabs" ref={tabs} role="tablist" aria-label="Blocos de treino" onKeyDown={tabKey}>
          <span className="tr-ind tr-c" ref={tabInd} style={{ '--c': block.color }} aria-hidden="true" />
          {G.blocks.map((b) => (
            <button key={b.id} data-key={b.id} id={'tr-tab-' + b.id} type="button" role="tab" aria-selected={b.id === block.id} aria-controls="tr-panel" tabIndex={b.id === block.id ? 0 : -1}
              className={'tr-tab tr-c' + (b.id === block.id ? ' on' : '')} style={{ '--c': b.color }} title={b.name} onClick={() => setSel(b.id)}>
              <i aria-hidden="true" /><span className="tr-tab-n">{b.name}</span>
              {G.defaultBlock === b.id && <em>padrão</em>}
              {b.id === curId && <span className="tr-tab-now" title="Bloco desta semana"><span className="tr-vh">(bloco desta semana)</span></span>}
            </button>
          ))}
        </div>
        <button type="button" className="tr-newblock" onClick={() => setBlockForm('new')}><Icon name="plus" size={16} /> <span className="tr-nb-t">Novo bloco</span></button>
      </div>

      <div id="tr-panel" role="tabpanel" aria-labelledby={'tr-tab-' + block.id}>
        <div className="tr-blockbar tr-c h-anim" style={{ '--c': block.color }}>
          <div className="tr-bb-info">
            <h3>{block.name}{isDefault && <span className="tr-bb-def">padrão</span>}</h3>
            <p className="tr-meta">
              <span><b>{block.type}</b></span>
              <span className="dot">MET {fmt(GYM_MET[block.type] ?? 5, 1)}</span>
              <span className="dot">recuperação ~{RECOVERY_H[block.type] || 48} h</span>
            </p>
            <p className="tr-meta">
              <span>{plural(sum.days, 'dia', 'dias')}</span>
              <span className="dot">{plural(sum.exercises, 'exercício', 'exercícios')}</span>
              <span className="dot">{fmt(sum.sets)} séries/sem.</span>
            </p>
          </div>
          <div className="tr-bmenu">
            <div className="tr-bb-acts" role="group" aria-label="Ações do bloco">{acts}</div>
            <button type="button" className="tr-bb-more" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-haspopup="menu" aria-label={'Ações do bloco ' + block.name}>
              <Icon name={menu ? 'x' : 'more'} size={menu ? 16 : 20} stroke={menu ? 1.8 : 2.6} />
            </button>
            {menu && <div className="tr-menu" role="menu" aria-label={'Ações do bloco ' + block.name}>{acts}</div>}
          </div>
        </div>

        <div className="tr-days" ref={chips} aria-label="Dia da semana">
          <span className="tr-dind" ref={chipInd} aria-hidden="true" />
          {block.days.map((day, i) => {
            const done = isCur && !!data.logs[ymd(addDays(monday, i))]?.gym
            const st = done ? 'done' : day.rest || !day.exercises.length ? 'rest' : 'train'
            return (
              <button key={i} data-key={i} type="button" className={'tr-dchip ' + st + (i === active ? ' on' : '') + (i === dow(t) ? ' is-today' : '')}
                aria-pressed={i === active} aria-label={DAYS[i] + (i === dow(t) ? ' (hoje)' : '') + (st === 'rest' ? ', descanso' : done ? ', feito' : '')} onClick={() => pickDay(i)}>
                <span>{DAYS_SHORT[i]}</span>
                <i aria-hidden="true">{done && <Icon name="check" size={9} stroke={3.4} />}</i>
              </button>
            )
          })}
        </div>

        <ol className="tr-week" ref={week}>
          {block.days.map((day, i) => (
            <Day key={block.id + i} day={day} i={i} active={i === active} isToday={i === dow(t)}
              done={isCur && !!data.logs[ymd(addDays(monday, i))]?.gym}
              onRest={(v) => setRest(i, v)}
              onTitle={(v) => upDay(i, (d) => { d.title = v })}
              onAdd={() => setExForm({ dayIdx: i, n: 0 })}
              onEdit={(ex) => setExForm({ dayIdx: i, ex, n: 0 })}
              onMove={(j, dir) => moveEx(i, j, dir)}
              onAsk={(ex) => confirmRemove(i, ex)}
              onRemove={(id) => removeEx(i, id)}
              onVideo={setVideo} />
          ))}
        </ol>
      </div>

      {blockForm && <BlockForm initial={blockForm === 'new' ? null : blockForm} onSave={saveBlock} onClose={() => setBlockForm(null)}
        onRemove={blockForm === 'new' ? null : async () => { if (await delBlock()) setBlockForm(null) }} />}
      {exForm && (
        <GymExerciseForm key={exForm.n} initial={exForm.ex} dayLabel={DAYS[exForm.dayIdx]} onSave={saveEx} onClose={() => setExForm(null)}
          onRemove={exForm.ex ? async () => { if (await confirmRemove(exForm.dayIdx, exForm.ex)) { removeEx(exForm.dayIdx, exForm.ex.id); setExForm(null) } } : null} />
      )}
      {video && <VideoModal ex={video} onClose={() => setVideo(null)} />}
    </section>
  )
}

/* ---------- um dia da agenda ---------- */
function Day({ day, i, active, isToday, done, onRest, onTitle, onAdd, onEdit, onMove, onAsk, onRemove, onVideo }) {
  const li = useRef(null)
  const list = useRef(null)
  const known = useRef(null)
  const prevH = useRef(0)
  const dot = useRef(null)
  const wasDone = useRef(done)
  const [open, setOpen] = useState(null) // id do exercício com as ações abertas (toque)
  const exs = day.exercises || []
  const muscles = dayMuscles(day)
  const closeOpen = useCallback(() => setOpen(null), [])
  useDismiss(open, open ? `[data-id="${CSS.escape(open)}"]` : '', closeOpen)

  // Descanso: a altura do dia anima entre o antes e o depois
  const toggleRest = (v) => { prevH.current = li.current?.offsetHeight || 0; onRest(v) }
  useLayoutEffect(() => {
    const h = prevH.current
    prevH.current = 0
    if (!h || reduced() || !li.current) return
    gsap.fromTo(li.current, { height: h, overflow: 'hidden' }, { height: 'auto', duration: 0.45, ease: 'power3.inOut', clearProps: 'height,overflow' })
  }, [day.rest])

  // exercício novo entra (o primeiro render não anima)
  useLayoutEffect(() => {
    const ids = (day.exercises || []).map((e) => e.id)
    if (known.current && list.current && !reduced()) {
      for (const id of ids) {
        if (known.current.has(id)) continue
        const el = list.current.querySelector(`[data-id="${CSS.escape(id)}"]`)
        if (el) gsap.from(el, { y: 12, opacity: 0, scale: 0.97, duration: 0.45, ease: 'expo.out', clearProps: 'opacity,transform' })
      }
    }
    known.current = new Set(ids)
  }, [day.exercises])

  // concluir hoje: o ponto do dia aparece com um pulo
  useLayoutEffect(() => {
    if (done && !wasDone.current && dot.current && !reduced()) gsap.fromTo(dot.current, { scale: 0 }, { scale: 1, duration: 0.6, ease: 'back.out(2.6)' })
    wasDone.current = done
  }, [done])

  // ações (toque): a barra abre abaixo do cartão
  useLayoutEffect(() => {
    if (!open || reduced() || !list.current) return
    const act = list.current.querySelector(`[data-id="${CSS.escape(open)}"] .tr-ex-act`)
    if (act && getComputedStyle(act).flexBasis === '100%') gsap.from(act, { height: 0, opacity: 0, duration: 0.3, ease: 'power3.out', clearProps: 'height,opacity' })
  }, [open])

  // remover: confirma, o cartão recolhe e só então sai dos dados
  const remove = async (ex, e) => {
    const el = e.currentTarget.closest('li')
    setOpen(null)
    if (!(await onAsk(ex))) return
    if (!el || reduced()) return onRemove(ex.id)
    gsap.to(el, { opacity: 0, scale: 0.94, height: 0, paddingTop: 0, paddingBottom: 0, marginTop: 0, duration: 0.3, ease: 'power2.in', onComplete: () => onRemove(ex.id) })
  }

  const cls = 'tr-day h-anim' + (day.rest ? ' is-rest' : '') + (isToday ? ' is-today' : '') + (done ? ' is-done' : '') + (active ? ' is-active' : '')
  return (
    <li className={cls} ref={li} aria-label={DAYS[i]}>
      <div className="tr-rail">
        <div className="tr-rail-top">
          <span className="tr-dow">{DAYS[i]}</span>
          {isToday && <em className="tr-hojepill">Hoje</em>}
          {done && <i className="tr-donedot" ref={dot} title="Treino feito"><Icon name="check" size={11} stroke={3} /></i>}
        </div>
        {!day.rest && (
          <>
            <textarea className="tr-title-in" rows={1} value={day.title} onChange={(e) => onTitle(e.target.value.replace(/\s*\n+\s*/g, ' '))}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }}
              placeholder="Ex.: Perna — quadríceps" aria-label={'Título do treino de ' + DAYS[i].toLowerCase()} />
            <p className="tr-meta">
              <span>{plural(exs.length, 'exercício', 'exercícios')}</span>
              {exs.length > 0 && <span className="dot">{plural(daySets(day), 'série', 'séries')}</span>}
            </p>
            {muscles.length > 0 && <ul className="tr-mtags" aria-label="Músculos">{muscles.map((m) => <li key={m}>{MUSCLES[m]?.label || m}</li>)}</ul>}
          </>
        )}
        <div className="tr-resttog"><Toggle checked={day.rest} label="Descanso" onChange={toggleRest} /></div>
      </div>

      <div className="tr-body">
        {day.rest ? (
          <p className="tr-rest-line"><Icon name="moon" size={16} /> <b>Descanso</b> <span>{exs.length ? `${plural(exs.length, 'exercício guardado', 'exercícios guardados')} — desligue para voltar` : 'Sem treino neste dia'}</span></p>
        ) : (
          <ul className="tr-exs" ref={list}>
            {exs.map((ex, j) => (
              <li key={ex.id} data-id={ex.id} className={'tr-ex' + (open === ex.id ? ' open' : '')}>
                <ExerciseThumb ex={ex} onClick={() => onVideo(ex)} />
                <button type="button" className="tr-ex-main" onClick={() => onEdit(ex)} title={'Editar ' + ex.name}>
                  <span className="tr-ex-name">{ex.name}</span>
                  <span className="tr-ex-sr"><b>{ex.sets} × {ex.reps}</b>{ex.machine && <span>{ex.machine}</span>}</span>
                </button>
                <button type="button" className="tr-ex-more" onClick={() => setOpen(open === ex.id ? null : ex.id)}
                  aria-expanded={open === ex.id} aria-controls={'tr-act-' + ex.id} aria-label={'Ações de ' + ex.name}>
                  <Icon name={open === ex.id ? 'x' : 'more'} size={open === ex.id ? 16 : 20} stroke={open === ex.id ? 1.8 : 2.6} />
                </button>
                <span className="tr-ex-act" id={'tr-act-' + ex.id}>
                  <button type="button" onClick={() => onMove(j, -1)} disabled={j === 0} aria-label={'Subir ' + ex.name} title="Subir"><Icon name="chev" size={14} style={{ rotate: '-90deg' }} /><span>Subir</span></button>
                  <button type="button" onClick={() => onMove(j, 1)} disabled={j === exs.length - 1} aria-label={'Descer ' + ex.name} title="Descer"><Icon name="chev" size={14} style={{ rotate: '90deg' }} /><span>Descer</span></button>
                  <button type="button" className="del" onClick={(e) => remove(ex, e)} aria-label={'Remover ' + ex.name} title="Remover"><Icon name="trash" size={14} /><span>Remover</span></button>
                </span>
              </li>
            ))}
            <li className="tr-ex-addli">
              <button type="button" className="tr-ex-add" onClick={onAdd}><Icon name="plus" size={16} /> {exs.length ? 'Adicionar exercício' : 'Adicionar o primeiro exercício'}</button>
            </li>
          </ul>
        )}
      </div>
    </li>
  )
}
