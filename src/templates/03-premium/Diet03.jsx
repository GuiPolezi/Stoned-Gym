import { useRef, useState } from 'react'
import { useStore } from '../../store'
import { FoodForm, MealForm } from '../../pages/Diet'
import { ask } from '../../components/ui'
import { calorieTarget, fmt } from '../../lib/calc'
import { dietOf, dietTotals, ensureDiet, foodKcal, mealTotals, mealsByTime } from '../../lib/model'
import { uid } from '../../lib/storage'
import { gsap, useMotion } from '../shared/motion'

/*
 * Dieta do T03 como um cardápio tipográfico: o total do dia em frase, uma régua fina contra a
 * meta do perfil, e as refeições em linhas com pontilhado até as calorias. Sem cartões.
 * Os formulários são os mesmos da tela atual (exportados de pages/Diet.jsx).
 */

const MACROS = [['protein', 'Proteína', 4], ['carbs', 'Carboidratos', 4], ['fat', 'Gorduras', 9]]

function Ruler({ kcal, target }) {
  const lo = target ? target * 0.95 : null
  const hi = target ? target * 1.05 : null
  const max = Math.max(1, target ? target * 1.25 : 0, kcal * 1.05)
  const pct = (v) => `${Math.min(100, (v / max) * 100)}%`
  const label = target
    ? `${fmt(kcal)} kcal no plano; meta entre ${fmt(lo)} e ${fmt(hi)} kcal`
    : `${fmt(kcal)} kcal no plano; sem meta (complete o perfil)`
  return (
    <figure className="t3-ruler" role="img" aria-label={label}>
      <div className="t3-ruler-track">
        {target && <span className="t3-ruler-band" style={{ left: pct(lo), width: `calc(${pct(hi)} - ${pct(lo)})` }} />}
        <span className="t3-ruler-fill" style={{ transform: `scaleX(${Math.min(1, kcal / max)})` }} />
      </div>
      <div className="t3-ruler-marks" aria-hidden="true">
        <span>0</span>
        {target && <span className="t3-ruler-goal" style={{ left: pct(target) }}>meta {fmt(target)}</span>}
      </div>
    </figure>
  )
}

export default function Diet03() {
  const { data, update } = useStore()
  const diet = dietOf(data)
  const tot = dietTotals(diet)
  const meals = mealsByTime(diet)
  const target = calorieTarget(data.profile)
  const w = +data.profile.weight
  const [foodForm, setFoodForm] = useState(null) // { meal, food? }
  const [mealForm, setMealForm] = useState(null) // 'new' | meal
  const [notes, setNotes] = useState(diet.notes || '')
  const ref = useRef(null)
  const macroKcal = MACROS.reduce((a, [k, , kc]) => a + tot[k] * kc, 0)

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
  const removeFood = (meal, food) => upMeal(meal.id, (m) => { m.foods = m.foods.filter((x) => x.id !== food.id) })
  const saveNotes = () => { if (notes !== (diet.notes || '')) up((dt) => { dt.notes = notes }) }

  let verdict = 'Complete o perfil (peso, altura, idade) para comparar com uma meta.'
  if (target) {
    if (tot.kcal < target * 0.95) verdict = `Faltam ${fmt(target * 0.95 - tot.kcal)} kcal para a faixa da meta.`
    else if (tot.kcal > target * 1.05) verdict = `${fmt(tot.kcal - target * 1.05)} kcal acima da faixa da meta.`
    else verdict = 'Dentro da faixa da meta (±5%).'
  }

  // entrada única do herói (a mesma da Início); a régua cresce junto
  useMotion(ref, ({ q, reduce: r }) => {
    if (r) return undefined
    gsap.timeline({ delay: 0.1 })
      .from(q('.t3-hero .t3-line-in'), { yPercent: 110, duration: 0.7, ease: 't3-enter', stagger: 0.08 })
      .from(q('[data-enter-item]'), { opacity: 0, y: 12, duration: 0.52, ease: 't3-enter', stagger: 0.06 }, 0.35)
      .from(q('.t3-ruler-fill'), { scaleX: 0, duration: 0.9, ease: 't3-enter' }, 0.45)
    return undefined
  }, [])

  return (
    <article className="t3-page" ref={ref}>
      <section className="t3-hero t3-hero-short" aria-labelledby="t3-diet-h1">
        <p className="t3-kicker" data-enter-item>Dieta · o mesmo plano todos os dias</p>
        <h1 id="t3-diet-h1" className="t3-h1">
          <span className="t3-line"><span className="t3-line-in">{fmt(tot.kcal)} kcal por dia,</span></span>
          <span className="t3-line t3-l2"><span className="t3-line-in">{meals.length ? `em ${meals.length} ${meals.length === 1 ? 'refeição' : 'refeições'}.` : 'sem refeições ainda.'}</span></span>
        </h1>
        <p className="t3-lead" data-enter-item>
          {target ? <>A meta do seu perfil é {fmt(target)} kcal. {verdict}</> : verdict}
          {w > 0 && <> Proteína: {fmt(tot.protein)} g, {fmt(tot.protein / w, 1)} g/kg (o recomendado é 1,6 a 2,2).</>}
        </p>
        <div data-enter-item><Ruler kcal={tot.kcal} target={target} /></div>
        <dl className="t3-macros" data-enter-item>
          {MACROS.map(([k, l, kc]) => (
            <div key={k}>
              <dt>{l}</dt>
              <dd>{fmt(tot[k])} g<small>{macroKcal > 0 ? ` · ${fmt((tot[k] * kc / macroKcal) * 100)}%` : ''}</small></dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="t3-sec" aria-labelledby="t3-menu">
        <div className="t3-sec-head">
          <h2 id="t3-menu">O cardápio</h2>
          <button type="button" className="t3-btn t3-btn-2" onClick={() => setMealForm('new')}>Nova refeição</button>
        </div>
        {meals.map((m) => {
          const mt = mealTotals(m)
          return (
            <article key={m.id} className="t3-meal" aria-labelledby={`t3-m-${m.id}`}>
              <header className="t3-meal-head">
                <span className="t3-num t3-time">{m.time || '—'}</span>
                <h3 id={`t3-m-${m.id}`}>{m.name}</h3>
                <span className="t3-num t3-meal-kcal">{fmt(mt.kcal)} kcal</span>
              </header>
              {m.foods.length ? (
                <ul className="t3-foods">
                  {m.foods.map((f) => (
                    <li key={f.id}>
                      <button type="button" className="t3-food" onClick={() => setFoodForm({ meal: m, food: f })} aria-label={`Editar ${f.name}`}>
                        <span className="t3-food-name">{f.name}{f.qty && <small> · {f.qty}</small>}</span>
                        <span className="t3-lead-dots" aria-hidden="true" />
                        <span className="t3-num">{fmt(foodKcal(f))} kcal</span>
                      </button>
                      <button type="button" className="t3-x" onClick={() => removeFood(m, f)} aria-label={`Remover ${f.name}`}>×</button>
                    </li>
                  ))}
                </ul>
              ) : <p className="t3-meta t3-empty">Nenhum alimento ainda.</p>}
              <div className="t3-meal-foot">
                <button type="button" className="t3-link" onClick={() => setFoodForm({ meal: m })}>Adicionar alimento</button>
                <button type="button" className="t3-link" onClick={() => setMealForm(m)}>Editar refeição</button>
                <button type="button" className="t3-link t3-link-quiet" onClick={() => removeMeal(m)}>Excluir</button>
              </div>
            </article>
          )
        })}
      </section>

      <section className="t3-sec" aria-labelledby="t3-notes">
        <h2 id="t3-notes">Observações</h2>
        <label className="t3-field">
          <span>Orientações do nutricionista, suplementos, substituições</span>
          <textarea rows="4" value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={saveNotes} />
        </label>
        <p className="t3-meta">Meta calórica e proteína vêm do seu perfil. São estimativas: siga a orientação do seu nutricionista.</p>
      </section>

      {mealForm && <MealForm initial={mealForm === 'new' ? null : mealForm} onSave={saveMeal} onClose={() => setMealForm(null)} />}
      {foodForm && <FoodForm initial={foodForm.food} mealName={foodForm.meal.name} onSave={saveFood} onClose={() => setFoodForm(null)} />}
    </article>
  )
}
