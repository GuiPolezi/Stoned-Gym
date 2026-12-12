import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useStore } from '../store'
import { Counter, Icon, Modal, Title, ask } from '../components/ui'
import { calorieTarget, fmt } from '../lib/calc'
import { dietOf, dietTotals, ensureDiet, foodKcal, gramsOrNull, macroKcal, mealTotals, mealsByTime, numOrNull } from '../lib/model'
import { uid } from '../lib/storage'
import { burst } from '../lib/burst'

gsap.registerPlugin(ScrollTrigger)

/** Macros: chave, rótulo, letra, kcal por grama. Cores vêm das classes .dt-p/.dt-c/.dt-g (texto × barra por tema). */
const MACROS = [
  ['protein', 'Proteína', 'P', 4, 'dt-p'],
  ['carbs', 'Carboidratos', 'C', 4, 'dt-c'],
  ['fat', 'Gorduras', 'G', 9, 'dt-g'],
]
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const plural = (n, um, varios) => `${fmt(n)} ${n === 1 ? um : varios}`

/** Faixa de proteína (g) e de calorias (±5% da meta) a partir do perfil. */
function goals(profile) {
  const target = calorieTarget(profile)
  const w = +profile.weight || null
  return {
    target,
    kLo: target ? target * 0.95 : null,
    kHi: target ? target * 1.05 : null,
    w,
    pLo: w ? w * 1.6 : null,
    pHi: w ? w * 2.2 : null,
  }
}

export default function Diet() {
  const { data, update } = useStore()
  const diet = dietOf(data)
  const tot = dietTotals(diet)
  const g = goals(data.profile)
  const meals = mealsByTime(diet)
  const [foodForm, setFoodForm] = useState(null) // { meal, food?, n }
  const [mealForm, setMealForm] = useState(null) // 'new' | meal
  const [how, setHow] = useState(false)
  const root = useRef(null)
  const sumRef = useRef(null)

  const up = (fn) => update((d) => fn(ensureDiet(d)))
  const upMeal = (id, fn) => up((dt) => { const m = dt.meals.find((x) => x.id === id); if (m) fn(m) })

  const saveMeal = (f) => {
    if (mealForm === 'new') up((dt) => { dt.meals.push({ id: uid(), ...f, foods: [] }) })
    else upMeal(mealForm.id, (m) => Object.assign(m, f))
    setMealForm(null)
  }
  const removeMeal = async (m) => {
    const msg = m.foods.length ? `Excluir "${m.name}" e ${plural(m.foods.length, 'alimento', 'alimentos')}?` : `Excluir "${m.name}"?`
    if (!(await ask(msg, { ok: 'Excluir', title: 'Excluir refeição', danger: true }))) return false
    up((dt) => { dt.meals = dt.meals.filter((x) => x.id !== m.id) })
    return true
  }
  const saveFood = (food, again) => {
    upMeal(foodForm.meal.id, (m) => {
      const i = m.foods.findIndex((x) => x.id === food.id)
      if (i >= 0) m.foods[i] = food
      else m.foods.push(food)
    })
    setFoodForm(again ? { meal: foodForm.meal, n: Date.now() } : null)
  }
  const moveFood = (id, i, dir) => upMeal(id, (m) => {
    const j = i + dir
    if (j < 0 || j >= m.foods.length) return
    ;[m.foods[i], m.foods[j]] = [m.foods[j], m.foods[i]]
  })

  // entrada: título, subtítulo e cada seção conforme o scroll (receita da Início/Perfil)
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
        tl.from('.dt-head .h-rise', { yPercent: 110, duration: 1.1 })
          .from('.dt-head .h-sub', { opacity: 0, y: 12, duration: 0.8 }, 0.15)
        for (const s of gsap.utils.toArray('.dt .h-sec')) {
          const st = { trigger: s, start: 'top 85%', once: true }
          const from = (sel, vars) => { const els = s.querySelectorAll(sel); if (els.length) gsap.from(els, { ...vars, scrollTrigger: st }) }
          from('.h-rise', { yPercent: 110, duration: 1.1, ease: 'expo.out' })
          from('.h-sub', { opacity: 0, y: 12, duration: 0.8, ease: 'expo.out', delay: 0.15 })
          from('.h-anim', { opacity: 0, y: 28, duration: 0.9, ease: 'expo.out', stagger: 0.07, delay: 0.2 })
          from('.dt-rail-line', { scaleY: 0, transformOrigin: 'top center', duration: 1, ease: 'expo.out', stagger: 0.07, delay: 0.25 })
          from('.dt-dot', { scale: 0, duration: 0.55, ease: 'back.out(2)', stagger: 0.07, delay: 0.35 })
          from('.dt-seg, .dt-bar-fill', { scaleX: 0, transformOrigin: 'left center', duration: 1, ease: 'power3.out', stagger: 0.06, delay: 0.3 })
        }
      })
    }, root)
    return () => ctx.revert()
  }, [])

  return (
    <div className="page dt" ref={root}>
      <header className="dt-head">
        <Title as="h1" className="xl dt-title">Dieta</Title>
        <p className="dt-sub h-sub">
          Um plano único para todos os dias.{' '}
          {g.target
            ? <>Sua meta é <b>{fmt(g.target)} kcal</b>{g.pLo && <> e <b>{fmt(g.pLo)}–{fmt(g.pHi)} g</b> de proteína</>}.</>
            : 'Complete peso, altura e idade no Perfil para ver sua meta calórica.'}
        </p>
      </header>

      <SummaryStrip tot={tot} g={g} sumRef={sumRef} />

      <div className="dt-top">
        <section className="h-sec dt-meals">
          <Title>Refeições</Title>
          <p className="pf-sec-sub h-sub">
            {meals.length ? <>{plural(meals.length, 'refeição', 'refeições')} · <b>{fmt(tot.kcal)} kcal</b> no dia</> : 'Monte seu dia: comece pela primeira refeição.'}
          </p>
          <ol className="dt-line">
            {meals.map((m) => (
              <MealSlot key={m.id} meal={m}
                onEdit={() => setMealForm(m)}
                onAddFood={() => setFoodForm({ meal: m, n: 0 })}
                onEditFood={(food) => setFoodForm({ meal: m, food, n: 0 })}
                onMoveFood={(i, dir) => moveFood(m.id, i, dir)}
                onRemoveFood={(i) => upMeal(m.id, (x) => { x.foods.splice(i, 1) })} />
            ))}
            <li className="dt-slot add">
              <span className="dt-time" aria-hidden="true" />
              <span className="dt-rail" aria-hidden="true"><i className="dt-dot hollow" /></span>
              <button type="button" className="dt-new h-anim" onClick={() => setMealForm('new')}><Icon name="plus" size={16} /> Nova refeição</button>
            </li>
          </ol>
        </section>

        <aside className="h-sec dt-aside" aria-label="Resumo do dia">
          <Summary tot={tot} g={g} sumRef={sumRef} onHow={() => setHow(true)} />
        </aside>
      </div>

      <Notes value={diet.notes || ''} onSave={(v) => up((dt) => { dt.notes = v })} />

      {mealForm && (
        <MealForm initial={mealForm === 'new' ? null : mealForm} onSave={saveMeal} onClose={() => setMealForm(null)}
          onRemove={mealForm === 'new' ? null : async () => { if (await removeMeal(mealForm)) setMealForm(null) }} />
      )}
      {foodForm && (
        <FoodForm key={foodForm.n} initial={foodForm.food} mealName={foodForm.meal.name} onSave={saveFood} onClose={() => setFoodForm(null)}
          onRemove={foodForm.food ? () => { upMeal(foodForm.meal.id, (m) => { m.foods = m.foods.filter((x) => x.id !== foodForm.food.id) }); setFoodForm(null) } : null} />
      )}

      <Modal open={how} onClose={() => setHow(false)} title="Como calculamos">
        <div className="pf-how">
          <p className="pf-how-lead">Os totais somam todos os alimentos do plano. São <b>estimativas</b> — siga a orientação do seu nutricionista.</p>
          <ul className="dt-how-list">
            <li><b>Calorias do alimento</b><span>O valor informado ou, se vazio, 4 kcal/g de proteína e carboidrato + 9 kcal/g de gordura.</span></li>
            <li><b>Meta calórica</b><span>Gasto diário (TMB × nível de atividade) ajustado pelo objetivo do Perfil. “Na meta” = até 5% para cima ou para baixo.</span></li>
            <li><b>Proteína</b><span>Faixa de 1,6 a 2,2 g por kg de peso corporal por dia.</span></li>
          </ul>
        </div>
      </Modal>
    </div>
  )
}

/* ---------- resumo do dia ---------- */
function kcalState(v, g) {
  if (!g.target) return null
  if (v < g.kLo) return { k: 'under', l: `faltam ${fmt(g.kLo - v)} kcal` }
  if (v > g.kHi) return { k: 'over', l: `+${fmt(v - g.kHi)} kcal acima` }
  return { k: 'ok', l: 'na meta' }
}

function Summary({ tot, g, sumRef, onHow }) {
  const st = kcalState(tot.kcal, g)
  const prev = useRef(st?.k)
  const badge = useRef(null)
  const ring = useRef(null)
  // ao entrar na meta: selo pula e sai um burst âmbar do anel
  useEffect(() => {
    if (st?.k && prev.current && st.k !== prev.current && !reduced()) {
      gsap.fromTo(badge.current, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(2.4)' })
      if (st.k === 'ok' && prev.current === 'under') burst(ring.current, 'var(--dt-kcal-bar)')
    }
    prev.current = st?.k
  }, [st?.k])

  const macroKcalTot = MACROS.reduce((a, [k, , , kc]) => a + tot[k] * kc, 0)
  const pMax = Math.max(1, g.pHi ? g.pHi * 1.25 : 0, tot.protein)
  const pct = (v) => `${Math.min(100, (v / pMax) * 100)}%`
  let pStatus = 'Informe seu peso no Perfil'
  if (g.pLo) {
    if (tot.protein < g.pLo) pStatus = `faltam ${fmt(g.pLo - tot.protein, 1)} g`
    else if (tot.protein > g.pHi) pStatus = `${fmt(tot.protein - g.pHi, 1)} g acima`
    else pStatus = 'dentro da faixa'
  }

  return (
    <div className="h-card dt-sum h-anim" ref={sumRef}>
      <div className="dt-sum-ring" ref={ring}>
        <Ring value={tot.kcal} target={g.target} />
        <div className="dt-ring-c">
          <b><Counter value={tot.kcal} /></b>
          <span>{g.target ? `de ${fmt(g.target)} kcal` : 'kcal no dia'}</span>
          {st && <em ref={badge} className={'dt-state ' + st.k}><i aria-hidden="true" />{st.l}</em>}
        </div>
      </div>

      <div className="dt-sum-body">
        <div className="dt-meter dt-p">
          <div className="dt-meter-head"><span>Proteína</span><b>{fmt(tot.protein, 1)}{g.pLo && <em> / {fmt(g.pLo)}–{fmt(g.pHi)}</em>} g</b></div>
          <div className="dt-bar">
            {g.pLo && <i className="dt-ref" style={{ left: pct(g.pLo), width: `calc(${pct(g.pHi)} - ${pct(g.pLo)})` }} />}
            <i className="dt-bar-fill" style={{ width: pct(tot.protein) }} />
          </div>
          <span className="dt-meter-st">{pStatus}{g.w ? ` · ${fmt(tot.protein / g.w, 1)} g/kg` : ''}</span>
        </div>

        <div className="dt-split-wrap">
          <span className="dt-meter-head"><span>Divisão das calorias</span></span>
          {macroKcalTot > 0 ? (
            <>
              <div className="dt-split" role="img" aria-label={MACROS.map(([k, l, , kc]) => `${l} ${fmt((tot[k] * kc / macroKcalTot) * 100)}%`).join(', ')}>
                {MACROS.map(([k, , , kc, cls]) => tot[k] > 0 && <i key={k} className={'dt-seg ' + cls} style={{ flexGrow: tot[k] * kc }} />)}
              </div>
              <ul className="dt-legend">
                {MACROS.map(([k, l, , kc, cls]) => (
                  <li key={k} className={cls}><span><i aria-hidden="true" />{l}</span><b>{fmt(tot[k], 1)} g</b><em>{fmt((tot[k] * kc / macroKcalTot) * 100)}%</em></li>
                ))}
              </ul>
            </>
          ) : <p className="dt-empty-s">Informe proteínas, carboidratos e gorduras dos alimentos para ver a divisão.</p>}
        </div>

        <div className="dt-sum-foot">
          <span>Estimativas — siga seu nutricionista.</span>
          <button type="button" className="pf-how-link" onClick={onHow}><span className="pf-how-q" aria-hidden="true">?</span><span className="pf-how-t">Como calculamos?</span></button>
        </div>
      </div>
    </div>
  )
}

/** Anel de kcal: volta inteira = meta; faixa ±5% tracejada por fora; excedente acima da faixa em --dt-over. */
function Ring({ value, target, size = 200, stroke = 12, mini = false }) {
  const arc = useRef(null)
  const over = useRef(null)
  const first = useRef(true)
  const R = (size - stroke) / 2 - (mini ? 0 : 7)
  const C = 2 * Math.PI * R
  const frac = target ? Math.min(1, value / target) : value > 0 ? 1 : 0
  const ofrac = target ? Math.min(1, Math.max(0, value / target - 1.05)) : 0
  useLayoutEffect(() => {
    const to = { strokeDashoffset: C * (1 - frac) }
    const too = { strokeDashoffset: C * (1 - ofrac) }
    if (reduced()) { gsap.set(arc.current, to); gsap.set(over.current, too) }
    else {
      const d = first.current ? 1.3 : 0.6
      gsap.to(arc.current, { ...to, duration: d, ease: first.current ? 'expo.out' : 'power2.out', delay: first.current ? 0.3 : 0 })
      gsap.to(over.current, { ...too, duration: d, ease: 'power2.out', delay: first.current ? 1 : 0 })
    }
    first.current = false
  }, [frac, ofrac, C])
  const Ro = R + stroke / 2 + 5
  const Co = 2 * Math.PI * Ro
  const segO = (a, b) => ({ strokeDasharray: `${(b - a) * Co} ${Co}`, strokeDashoffset: -a * Co })
  return (
    <svg className={'dt-ring' + (mini ? ' mini' : '')} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        {!mini && target && <>
          <circle cx={size / 2} cy={size / 2} r={Ro} className="dt-ring-ref" style={segO(0.95, 1)} />
          <circle cx={size / 2} cy={size / 2} r={Ro} className="dt-ring-ref" style={segO(0, 0.05)} />
        </>}
        <circle cx={size / 2} cy={size / 2} r={R} className="dt-ring-trk" strokeWidth={stroke} />
        <circle ref={arc} cx={size / 2} cy={size / 2} r={R} className="dt-ring-arc" strokeWidth={stroke} strokeDasharray={`${C} ${C}`} strokeDashoffset={C} />
        <circle ref={over} cx={size / 2} cy={size / 2} r={R} className="dt-ring-over" strokeWidth={stroke} strokeDasharray={`${C} ${C}`} strokeDashoffset={C} />
      </g>
    </svg>
  )
}

/** Celular: faixa fixa sob o menu do topo com o resumo, quando o cartão do resumo sai da tela. */
function SummaryStrip({ tot, g, sumRef }) {
  const el = useRef(null)
  const [show, setShow] = useState(false)
  useEffect(() => {
    const target = sumRef.current
    if (!target) return
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: '-56px 0px 0px 0px' })
    io.observe(target)
    return () => io.disconnect()
  }, [sumRef])
  useLayoutEffect(() => {
    if (!el.current) return
    const to = show ? { autoAlpha: 1, y: 0 } : { autoAlpha: 0, y: -8 }
    if (reduced()) gsap.set(el.current, to)
    else gsap.to(el.current, { ...to, duration: 0.35, ease: 'power3.out', overwrite: 'auto' })
  }, [show])
  return (
    <div className="dt-strip" ref={el} aria-hidden={!show}>
      <Ring value={tot.kcal} target={g.target} size={32} stroke={4} mini />
      <b>{fmt(tot.kcal)}{g.target && <em> / {fmt(g.target)}</em>} kcal</b>
      <span className="dt-strip-m">
        {MACROS.map(([k, , L, , cls]) => <i key={k} className={cls}>{L} {fmt(tot[k])}</i>)}
      </span>
    </div>
  )
}

/* ---------- refeições ---------- */
function MealSlot({ meal, onEdit, onAddFood, onEditFood, onMoveFood, onRemoveFood }) {
  const t = mealTotals(meal)
  const list = useRef(null)
  const known = useRef(null)
  const macroKcalTot = MACROS.reduce((a, [k, , , kc]) => a + t[k] * kc, 0)

  // alimento novo entra abrindo a altura (o primeiro render não anima)
  useLayoutEffect(() => {
    const ids = meal.foods.map((f) => f.id)
    if (known.current && list.current && !reduced()) {
      for (const id of ids) {
        if (known.current.has(id)) continue
        const li = list.current.querySelector(`[data-id="${CSS.escape(id)}"]`)
        if (li) gsap.from(li, { height: 0, opacity: 0, duration: 0.4, ease: 'power3.out', clearProps: 'height,opacity' })
      }
    }
    known.current = new Set(ids)
  }, [meal.foods])

  // toque (≤860px ou sem hover): as ações de cada linha ficam atrás de um "⋯" e abrem numa barra abaixo da linha
  const [open, setOpen] = useState(null) // id do alimento com as ações abertas
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (!e.target.closest?.(`[data-id="${CSS.escape(open)}"]`)) setOpen(null) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(null) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc) }
  }, [open])
  useLayoutEffect(() => {
    if (!open || reduced() || !list.current) return
    const act = list.current.querySelector(`[data-id="${CSS.escape(open)}"] .dt-food-act`)
    if (act && getComputedStyle(act).flexBasis === '100%') gsap.from(act, { height: 0, opacity: 0, duration: 0.3, ease: 'power3.out', clearProps: 'height,opacity' })
  }, [open])

  // remover: a linha recolhe antes de sair dos dados
  const remove = (i, e) => {
    const li = e.currentTarget.closest('li')
    setOpen(null)
    if (!li || reduced()) return onRemoveFood(i)
    gsap.to(li, { height: 0, opacity: 0, paddingTop: 0, paddingBottom: 0, duration: 0.28, ease: 'power2.in', onComplete: () => onRemoveFood(i) })
  }

  return (
    <li className="dt-slot">
      <span className="dt-time">{meal.time || '—'}</span>
      <span className="dt-rail" aria-hidden="true"><i className="dt-rail-line" /><i className={'dt-dot' + (meal.foods.length ? '' : ' hollow')} /></span>
      <article className="h-card dt-meal h-anim">
        <header className="dt-meal-head">
          <div className="dt-meal-tt">
            <span className="dt-meal-time">{meal.time || 'Sem horário'}</span>
            <h3>{meal.name || 'Sem nome'}</h3>
            <p className="dt-meal-meta">
              <span>{plural(meal.foods.length, 'alimento', 'alimentos')}</span>
              {meal.foods.length > 0 && <> <span className="dot"><b>{fmt(t.kcal)} kcal</b></span> <span className="dot">{fmt(t.protein)} g prot.</span></>}
            </p>
          </div>
          <div className="dt-meal-act">
            <button type="button" className="dt-ic" onClick={onEdit} aria-label={'Editar ' + meal.name} title="Editar refeição"><Icon name="edit" size={16} /></button>
          </div>
        </header>
        {macroKcalTot > 0 && (
          <div className="dt-mini" aria-hidden="true">
            {MACROS.map(([k, , , kc, cls]) => t[k] > 0 && <i key={k} className={'dt-seg ' + cls} style={{ flexGrow: t[k] * kc }} />)}
          </div>
        )}
        {meal.foods.length ? (
          <ul className="dt-foods" ref={list}>
            {meal.foods.map((f, j) => {
              const est = f.kcal == null || f.kcal === ''
              return (
                <li key={f.id} data-id={f.id} className={'dt-food' + (open === f.id ? ' open' : '')}>
                  <button type="button" className="dt-food-main" onClick={() => onEditFood(f)} title={'Editar ' + f.name}>
                    <span className="dt-food-name">{f.name}</span>
                    <span className="dt-food-meta">
                      {f.qty && <span className="dt-qty">{f.qty}</span>}
                      {MACROS.map(([k, , L, , cls]) => <span key={k} className={'dt-mac ' + cls}>{L} {fmt(f[k] ?? 0, 1)}</span>)}
                    </span>
                    <span className="dt-food-kcal">{est && <em title="Calculado pelos macros">≈</em>}{fmt(foodKcal(f))}<small> kcal</small></span>
                  </button>
                  <button type="button" className="dt-food-more" onClick={() => setOpen(open === f.id ? null : f.id)}
                    aria-expanded={open === f.id} aria-controls={'dt-act-' + f.id} aria-label={'Ações de ' + f.name}>
                    <Icon name={open === f.id ? 'x' : 'more'} size={open === f.id ? 16 : 20} stroke={open === f.id ? 1.8 : 2.6} />
                  </button>
                  <span className="dt-food-act" id={'dt-act-' + f.id}>
                    <button type="button" onClick={() => onMoveFood(j, -1)} disabled={j === 0} aria-label={'Subir ' + f.name} title="Subir"><Icon name="chev" size={14} style={{ rotate: '-90deg' }} /><span>Subir</span></button>
                    <button type="button" onClick={() => onMoveFood(j, 1)} disabled={j === meal.foods.length - 1} aria-label={'Descer ' + f.name} title="Descer"><Icon name="chev" size={14} style={{ rotate: '90deg' }} /><span>Descer</span></button>
                    <button type="button" className="del" onClick={(e) => remove(j, e)} aria-label={'Remover ' + f.name} title="Remover"><Icon name="trash" size={14} /><span>Remover</span></button>
                  </span>
                </li>
              )
            })}
          </ul>
        ) : <p className="dt-meal-empty">Nada aqui ainda.</p>}
        <button type="button" className="dt-add" onClick={onAddFood}><Icon name="plus" size={15} /> {meal.foods.length ? 'Adicionar alimento' : 'Adicionar o primeiro alimento'}</button>
      </article>
    </li>
  )
}

/* ---------- observações (salvamento automático) ---------- */
function Notes({ value, onSave }) {
  const [v, setV] = useState(value)
  const [status, setStatus] = useState('saved')
  const saved = useRef(value)
  const change = (e) => { setV(e.target.value); setStatus(e.target.value === saved.current ? 'saved' : 'saving') }
  useEffect(() => {
    if (v === saved.current) return
    const id = setTimeout(() => { saved.current = v; onSave(v); setStatus('saved') }, 700)
    return () => clearTimeout(id)
  }, [v]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="h-sec dt-notes">
      <Title>Observações</Title>
      <p className="pf-sec-sub h-sub">Orientações do nutricionista, suplementos, substituições…</p>
      <div className="h-card dt-notes-card h-anim">
        <label className="pf-label" htmlFor="dt-notes">Anotações do plano <span className={'pf-autosave ' + (status === 'saved' ? 'ok' : 'busy')} role="status" aria-live="polite"><i aria-hidden="true" />{status === 'saved' ? 'Salvo' : 'Salvando…'}</span></label>
        <textarea id="dt-notes" rows="5" value={v} onChange={change} placeholder="Ex.: 3 L de água por dia · creatina 5 g no café · trocar arroz por batata-doce nos dias de descanso" />
      </div>
    </section>
  )
}

/* ---------- formulários (modais) ---------- */
/** Número decimal com vírgula (pt-BR): grava com ponto, mostra com vírgula. */
function Dec({ id, value, onChange, placeholder, unit, label, hint, autoFocus }) {
  return (
    <div className="pf-field">
      <label className="pf-label" htmlFor={id}>{label}</label>
      <div className={'pf-input' + (unit ? ' has-unit' : '')}>
        <input id={id} type="text" inputMode="decimal" autoComplete="off" enterKeyHint="next" autoFocus={autoFocus} placeholder={placeholder}
          value={String(value ?? '').replace('.', ',')}
          onChange={(e) => onChange(e.target.value.replace(',', '.').replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 7))} />
        {unit && <span className="pf-unit" aria-hidden="true">{unit}</span>}
      </div>
      {hint && <span className="pf-hint">{hint}</span>}
    </div>
  )
}

function FoodForm({ initial, mealName, onSave, onClose, onRemove }) {
  const [f, setF] = useState(() => ({ name: '', qty: '', kcal: '', protein: '', carbs: '', fat: '', ...initial }))
  const [err, setErr] = useState(false)
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const auto = macroKcal(f)
  const typed = numOrNull(f.kcal)
  const diff = typed != null && auto > 0 && Math.abs(typed - auto) / auto > 0.15
  const build = () => ({
    id: f.id || uid(), name: f.name.trim(), qty: String(f.qty || '').trim(),
    kcal: numOrNull(f.kcal), protein: gramsOrNull(f.protein), carbs: gramsOrNull(f.carbs), fat: gramsOrNull(f.fat),
  })
  const submit = (again) => {
    if (!f.name.trim()) { setErr(true); document.getElementById('dt-f-name')?.focus(); return }
    onSave(build(), again)
  }
  const total = 4 * (+f.protein || 0) + 4 * (+f.carbs || 0) + 9 * (+f.fat || 0)
  return (
    <Modal open onClose={onClose} title={(initial ? 'Editar alimento' : 'Novo alimento') + ' · ' + mealName}>
      <form className="dt-form" onSubmit={(e) => { e.preventDefault(); submit(false) }} noValidate>
        <div className="pf-fields">
          <div className={'pf-field pf-span' + (err && !f.name.trim() ? ' is-invalid' : '')}>
            <label className="pf-label" htmlFor="dt-f-name">Alimento <i className="pf-req-tag">obrigatório</i></label>
            <div className="pf-input"><input id="dt-f-name" autoFocus={!initial} value={f.name} onChange={(e) => set('name')(e.target.value)} placeholder="Ex.: Arroz branco" enterKeyHint="next" aria-invalid={err && !f.name.trim()} /></div>
            {err && !f.name.trim() && <span className="pf-hint pf-err">Informe o nome do alimento</span>}
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="dt-f-qty">Quantidade</label>
            <div className="pf-input"><input id="dt-f-qty" value={f.qty} onChange={(e) => set('qty')(e.target.value)} placeholder="150 g" enterKeyHint="next" /></div>
            <span className="pf-hint">Texto livre: 150 g, 2 un, 1 xícara</span>
          </div>
          <Dec id="dt-f-kcal" label="Calorias" unit="kcal" value={f.kcal} onChange={set('kcal')} placeholder={auto ? fmt(auto) : '0'} hint={auto ? `Vazio = ${fmt(auto)} kcal pelos macros` : 'Vazio = calculado pelos macros'} />
          <div className="dt-macros3 pf-span">
            <Dec id="dt-f-p" label="Proteína" unit="g" value={f.protein} onChange={set('protein')} placeholder="0" />
            <Dec id="dt-f-c" label="Carboidratos" unit="g" value={f.carbs} onChange={set('carbs')} placeholder="0" />
            <Dec id="dt-f-g" label="Gorduras" unit="g" value={f.fat} onChange={set('fat')} placeholder="0" />
          </div>
        </div>
        <div className="dt-preview" aria-live="polite">
          <div className="dt-mini" aria-hidden="true">
            {total > 0 ? MACROS.map(([k, , , kc, cls]) => +f[k] > 0 && <i key={k} className={'dt-seg ' + cls} style={{ flexGrow: (+f[k] || 0) * kc }} />) : <i className="dt-seg none" style={{ flexGrow: 1 }} />}
          </div>
          <span>
            {typed != null ? <><b>{fmt(typed)} kcal</b> informadas</> : auto > 0 ? <><b>≈ {fmt(auto)} kcal</b> pelos macros</> : 'Preencha as calorias ou os macros'}
            {diff && <em> · difere dos macros ({fmt(auto)} kcal)</em>}
          </span>
        </div>
        <div className="dt-form-actions">
          {onRemove && <button type="button" className="dt-link danger" onClick={onRemove}><Icon name="trash" size={14} /> Excluir alimento</button>}
          <button type="button" className="dt-link dt-cancel" onClick={onClose}>Cancelar</button>
          {!initial &&<button type="button" className="dt-link" onClick={() => submit(true)}>Salvar e adicionar outro</button>}
          <button type="submit" className="tbtn dt-save"><Icon name="check" size={16} /> Salvar</button>
        </div>
      </form>
    </Modal>
  )
}

function MealForm({ initial, onSave, onClose, onRemove }) {
  const [f, setF] = useState(() => ({ name: initial?.name || '', time: initial?.time || '' }))
  const [err, setErr] = useState(false)
  const bad = err && !f.name.trim()
  return (
    <Modal open onClose={onClose} title={initial ? 'Editar refeição' : 'Nova refeição'}>
      <form className="dt-form" noValidate onSubmit={(e) => { e.preventDefault(); if (!f.name.trim()) { setErr(true); return } onSave({ name: f.name.trim(), time: f.time }) }}>
        <div className="pf-fields">
          <div className={'pf-field' + (bad ? ' is-invalid' : '')}>
            <label className="pf-label" htmlFor="dt-m-name">Nome <i className="pf-req-tag">obrigatório</i></label>
            <div className="pf-input"><input id="dt-m-name" autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex.: Pré-treino" aria-invalid={bad} /></div>
            {bad && <span className="pf-hint pf-err">Informe o nome da refeição</span>}
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="dt-m-time">Horário</label>
            <div className="pf-input"><input id="dt-m-time" type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></div>
            <span className="pf-hint">Ordena a linha do tempo</span>
          </div>
        </div>
        <div className="dt-form-actions">
          {onRemove && <button type="button" className="dt-link danger" onClick={onRemove}><Icon name="trash" size={14} /> Excluir refeição</button>}
          <button type="button" className="dt-link dt-cancel" onClick={onClose}>Cancelar</button>
          <button type="submit" className="tbtn dt-save"><Icon name="check" size={16} /> Salvar</button>
        </div>
      </form>
    </Modal>
  )
}
