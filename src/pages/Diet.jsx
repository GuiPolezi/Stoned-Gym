import { useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useStore } from '../store'
import { Field, Icon, Modal, Stat, ask, useReveal } from '../components/ui'
import { calorieTarget, fmt } from '../lib/calc'
import { dietOf, dietTotals, ensureDiet, foodKcal, macroKcal, mealTotals, mealsByTime, gramsOrNull, numOrNull } from '../lib/model'
import { uid } from '../lib/storage'

const MACROS = [
  ['protein', 'Proteína', 'var(--cyan)', 4],
  ['carbs', 'Carboidratos', 'var(--lime)', 4],
  ['fat', 'Gorduras', 'var(--violet)', 9],
]

export function FoodForm({ initial, mealName, onSave, onClose }) {
  const [f, setF] = useState(() => ({ name: '', qty: '', kcal: '', protein: '', carbs: '', fat: '', ...initial }))
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const auto = macroKcal(f)
  const submit = (e) => {
    e.preventDefault()
    if (!f.name.trim()) return
    onSave({
      id: f.id || uid(),
      name: f.name.trim(),
      qty: f.qty.trim(),
      kcal: numOrNull(f.kcal),
      protein: gramsOrNull(f.protein),
      carbs: gramsOrNull(f.carbs),
      fat: gramsOrNull(f.fat),
    })
  }
  const num = (k) => <input type="number" min="0" step="any" inputMode="decimal" value={f[k] ?? ''} onChange={set(k)} placeholder="0" />
  return (
    <Modal open onClose={onClose} title={(initial ? 'Editar alimento' : 'Novo alimento') + ' · ' + mealName}>
      <form className="form-grid" onSubmit={submit}>
        <Field label="Alimento" span={2}><input autoFocus value={f.name} onChange={set('name')} placeholder="Ex.: Arroz branco" required /></Field>
        <Field label="Quantidade" hint="Texto livre: 150 g, 2 un, 1 xícara"><input value={f.qty} onChange={set('qty')} placeholder="150 g" /></Field>
        <Field label="Calorias (kcal)" hint={auto ? `Vazio = ${fmt(auto)} kcal pelos macros` : 'Vazio = calculado pelos macros'}>
          <input type="number" min="0" step="any" inputMode="decimal" value={f.kcal ?? ''} onChange={set('kcal')} placeholder={auto ? fmt(auto) : '0'} />
        </Field>
        <Field label="Proteína (g)">{num('protein')}</Field>
        <Field label="Carboidratos (g)">{num('carbs')}</Field>
        <Field label="Gorduras (g)">{num('fat')}</Field>
        <div className="form-actions" style={{ gridColumn: 'span 2' }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary">Salvar</button>
        </div>
      </form>
    </Modal>
  )
}

export function MealForm({ initial, onSave, onClose }) {
  const [f, setF] = useState(() => ({ name: initial?.name || '', time: initial?.time || '' }))
  return (
    <Modal open onClose={onClose} title={initial ? 'Editar refeição' : 'Nova refeição'}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); if (f.name.trim()) onSave({ name: f.name.trim(), time: f.time }) }}>
        <Field label="Nome"><input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex.: Pré-treino" required /></Field>
        <Field label="Horário"><input type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        <div className="form-actions" style={{ gridColumn: 'span 2' }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary">Salvar</button>
        </div>
      </form>
    </Modal>
  )
}

/** Barra de progresso com faixa-alvo [lo, hi]. */
function Meter({ label, value, lo, hi, unit, color, decimals = 0 }) {
  const has = lo != null && hi != null
  const max = Math.max(1, has ? hi * 1.25 : 0, value)
  const pct = (v) => `${Math.min(100, (v / max) * 100)}%`
  let status = 'Defina peso e medidas no perfil'
  if (has) {
    if (value < lo) status = `faltam ${fmt(lo - value, decimals)} ${unit}`
    else if (value > hi) status = `${fmt(value - hi, decimals)} ${unit} acima`
    else status = 'dentro da meta'
  }
  return (
    <div className="meter">
      <div className="meter-head">
        <span>{label}</span>
        <b>{fmt(value, decimals)}{has && <em> / {lo === hi ? fmt(lo) : `${fmt(lo)}–${fmt(hi)}`}</em>} {unit}</b>
      </div>
      <div className="meter-track">
        {has && <i className="meter-ref" style={{ left: pct(lo), width: `calc(${pct(hi)} - ${pct(lo)})` }} />}
        <div className="meter-fill" style={{ width: pct(value), background: color }} />
      </div>
      <span className="meter-status">{status}</span>
    </div>
  )
}

function Summary({ tot, profile }) {
  const ref = useRef(null)
  const target = calorieTarget(profile)
  const w = +profile.weight
  const macroKcalTot = MACROS.reduce((a, [k, , , kc]) => a + tot[k] * kc, 0)
  // entrada só ao montar; mudanças de total depois animam a largura via CSS (transition)
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.meter-fill, .macro-split i', { scaleX: 0, transformOrigin: 'left', duration: 1, ease: 'expo.out', stagger: 0.05 })
    }, ref)
    return () => ctx.revert()
  }, [])
  return (
    <div className="diet-summary" ref={ref}>
      <div className="stats-grid">
        <Stat label="Calorias do plano" value={tot.kcal} suffix=" kcal" hint={target ? `meta ${fmt(target)} kcal` : 'complete o perfil'} accent="var(--amber)" />
        {MACROS.map(([k, l, c]) => (
          <Stat key={k} label={l} value={tot[k]} decimals={1} suffix=" g" hint={w ? `${fmt(tot[k] / w, 1)} g/kg` : undefined} accent={c} />
        ))}
      </div>
      <div className="panel diet-goals">
        <Meter label="Calorias × meta" value={tot.kcal} lo={target ? target * 0.95 : null} hi={target ? target * 1.05 : null} unit="kcal" color="var(--amber)" />
        <Meter label="Proteína × recomendado" value={tot.protein} lo={w ? w * 1.6 : null} hi={w ? w * 2.2 : null} unit="g" color="var(--cyan)" decimals={1} />
        <div className="macro">
          <div className="meter-head"><span>Divisão das calorias</span></div>
          {macroKcalTot > 0 ? (
            <>
              <div className="macro-split">
                {MACROS.map(([k, l, c, kc]) => tot[k] > 0 && <i key={k} style={{ width: `${(tot[k] * kc / macroKcalTot) * 100}%`, background: c }} title={l} />)}
              </div>
              <div className="macro-legend">
                {MACROS.map(([k, l, c, kc]) => <span key={k}><i style={{ background: c }} />{l} {fmt((tot[k] * kc / macroKcalTot) * 100)}%</span>)}
              </div>
            </>
          ) : <span className="meter-status">Informe os macros dos alimentos para ver a divisão.</span>}
        </div>
        <p className="muted tiny">Meta calórica e proteína (1,6–2,2 g/kg) vêm do seu perfil. São estimativas — siga a orientação do seu nutricionista.</p>
      </div>
    </div>
  )
}

function MealCard({ meal, onEdit, onRemove, onAddFood, onEditFood, onMoveFood, onRemoveFood }) {
  const t = mealTotals(meal)
  return (
    <div className="meal">
      <div className="meal-head">
        <div>
          <span className="meal-time">{meal.time || 'sem horário'}</span>
          <h3>{meal.name}</h3>
        </div>
        <div className="row gap">
          <button className="icon-btn" onClick={onEdit} aria-label={'Editar ' + meal.name} title="Editar refeição"><Icon name="edit" size={15} /></button>
          <button className="icon-btn" onClick={onRemove} aria-label={'Excluir ' + meal.name} title="Excluir refeição"><Icon name="trash" size={15} /></button>
        </div>
      </div>
      {meal.foods.length ? (
        <ul className="ex-list">
          {meal.foods.map((f, j) => (
            <li key={f.id} className="ex-item food">
              <div className="ex-info" onClick={() => onEditFood(f)}>
                <b>{f.name}</b>
                <span>{f.qty && <>{f.qty} · </>}<em>{fmt(foodKcal(f))} kcal</em></span>
                <span className="food-macros">P {fmt(f.protein ?? 0, 1)} · C {fmt(f.carbs ?? 0, 1)} · G {fmt(f.fat ?? 0, 1)}</span>
              </div>
              <div className="ex-tools">
                <button onClick={() => onMoveFood(j, -1)} title="Subir" aria-label="Subir">↑</button>
                <button onClick={() => onMoveFood(j, 1)} title="Descer" aria-label="Descer">↓</button>
                <button onClick={() => onRemoveFood(j)} title="Remover" aria-label={'Remover ' + f.name}><Icon name="trash" size={13} /></button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="empty">Nenhum alimento ainda.</p>}
      <button className="add-ex" onClick={onAddFood}><Icon name="plus" size={15} /> Adicionar alimento</button>
      <div className="meal-foot">
        <b>{fmt(t.kcal)} kcal</b>
        <span>P {fmt(t.protein, 1)} g · C {fmt(t.carbs, 1)} g · G {fmt(t.fat, 1)} g</span>
      </div>
    </div>
  )
}

export default function Diet() {
  const { data, update } = useStore()
  const diet = dietOf(data)
  const tot = dietTotals(diet)
  const [foodForm, setFoodForm] = useState(null) // { meal, food? }
  const [mealForm, setMealForm] = useState(null) // 'new' | meal
  const [notes, setNotes] = useState(diet.notes || '')
  const ref = useReveal([])
  const gridRef = useRef(null)

  const up = (fn) => update((d) => fn(ensureDiet(d)))
  const upMeal = (id, fn) => up((dt) => { const m = dt.meals.find((x) => x.id === id); if (m) fn(m) })

  const saveMeal = (f) => {
    if (mealForm === 'new') up((dt) => { dt.meals.push({ id: uid(), ...f, foods: [] }) })
    else upMeal(mealForm.id, (m) => Object.assign(m, f))
    setMealForm(null)
  }
  const removeMeal = async (m) => {
    const msg = m.foods.length ? `Excluir "${m.name}" e seus ${m.foods.length} alimento(s)?` : `Excluir "${m.name}"?`
    if (!(await ask(msg, { ok: 'Excluir' }))) return
    up((dt) => { dt.meals = dt.meals.filter((x) => x.id !== m.id) })
  }
  const saveFood = (food) => {
    upMeal(foodForm.meal.id, (m) => {
      const i = m.foods.findIndex((x) => x.id === food.id)
      if (i >= 0) m.foods[i] = food
      else m.foods.push(food)
    })
    setFoodForm(null)
  }
  const moveFood = (id, i, dir) => upMeal(id, (m) => {
    const j = i + dir
    if (j < 0 || j >= m.foods.length) return
    ;[m.foods[i], m.foods[j]] = [m.foods[j], m.foods[i]]
  })
  const saveNotes = () => { if (notes !== (diet.notes || '')) up((dt) => { dt.notes = notes }) }

  useLayoutEffect(() => {
    const ctx = gsap.context(() => gsap.from('.meal', { y: 24, opacity: 0, duration: 0.6, ease: 'expo.out', stagger: 0.05, clearProps: 'all' }), gridRef)
    return () => ctx.revert()
  }, [])

  return (
    <div className="page" ref={ref}>
      <header className="page-head reveal">
        <div>
          <span className="eyebrow">Nutrição</span>
          <h1>Plano alimentar</h1>
          <p className="muted">Registre as refeições da sua dieta com quantidades, calorias e macros. Os totais do dia são comparados com a meta calórica e a proteína recomendada do seu perfil.</p>
        </div>
        <button className="btn primary" onClick={() => setMealForm('new')}><Icon name="plus" size={16} /> Nova refeição</button>
      </header>

      <section className="section reveal">
        <Summary tot={tot} profile={data.profile} />
      </section>

      <section className="section reveal">
        <div className="section-head"><h2>Refeições</h2><span className="muted small">{diet.meals.length} refeição(ões) por dia</span></div>
        <div className="meal-grid" ref={gridRef}>
          {mealsByTime(diet).map((m) => (
            <MealCard
              key={m.id}
              meal={m}
              onEdit={() => setMealForm(m)}
              onRemove={() => removeMeal(m)}
              onAddFood={() => setFoodForm({ meal: m })}
              onEditFood={(food) => setFoodForm({ meal: m, food })}
              onMoveFood={(i, dir) => moveFood(m.id, i, dir)}
              onRemoveFood={(i) => upMeal(m.id, (x) => { x.foods.splice(i, 1) })}
            />
          ))}
          <button className="meal meal-add" onClick={() => setMealForm('new')}><Icon name="plus" size={22} /><span>Nova refeição</span></button>
        </div>
      </section>

      <section className="section reveal">
        <div className="panel diet-notes">
          <h3>Observações</h3>
          <p className="muted small">Orientações do nutricionista, suplementos, substituições…</p>
          <textarea rows="4" value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={saveNotes} placeholder="Ex.: 3 L de água por dia · creatina 5 g no café · trocar arroz por batata-doce nos dias de descanso" />
        </div>
      </section>

      {mealForm && <MealForm initial={mealForm === 'new' ? null : mealForm} onSave={saveMeal} onClose={() => setMealForm(null)} />}
      {foodForm && <FoodForm initial={foodForm.food} mealName={foodForm.meal.name} onSave={saveFood} onClose={() => setFoodForm(null)} />}
    </div>
  )
}
