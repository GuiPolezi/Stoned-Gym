import { uid } from './storage'
import { detectMuscles } from './muscles'
import { addDays, dow, mondayOf, parseYmd, weekKey, ymd } from './dates'
import { GYM_MET, RUN_RECOVERY_H, gymKcal, runKcal, parsePace } from './calc'
import { RECOVERY_H } from './muscles'

const ex = (name, sets, reps, machine = '') => ({ id: uid(), name, sets, reps, machine, muscles: detectMuscles(name), image: '', video: null, notes: '' })
const rest = () => ({ rest: true, title: 'Descanso', exercises: [] })
const day = (title, exercises) => ({ rest: false, title, exercises })

function gymBlock(name, type, color, r) {
  return {
    id: uid(), name, type, color,
    days: [
      day('Perna — quadríceps & posterior', [
        ex('Agachamento livre', 4, r.heavy, 'Rack / gaiola'),
        ex('Leg press 45°', 3, r.mid, 'Leg press'),
        ex('Stiff com barra', 3, r.mid),
        ex('Cadeira flexora', 3, r.light, 'Cadeira flexora'),
        ex('Panturrilha em pé', 4, r.light, 'Máquina de panturrilha'),
      ]),
      day('Peito & tríceps', [
        ex('Supino reto com barra', 4, r.heavy, 'Banco reto'),
        ex('Supino inclinado com halteres', 3, r.mid),
        ex('Crucifixo no cross over', 3, r.light, 'Cross over'),
        ex('Tríceps corda', 3, r.light, 'Polia'),
      ]),
      day('Costas & bíceps', [
        ex('Barra fixa', 4, r.heavy),
        ex('Remada curvada', 3, r.mid),
        ex('Puxada frontal', 3, r.mid, 'Polia alta'),
        ex('Rosca direta', 3, r.light),
      ]),
      rest(),
      day('Ombros & core', [
        ex('Desenvolvimento com halteres', 4, r.mid),
        ex('Elevação lateral', 3, r.light),
        ex('Encolhimento com halteres', 3, r.light),
        ex('Prancha', 3, '45s'),
        ex('Abdominal crunch', 3, r.light),
      ]),
      day('Glúteos & posterior', [
        ex('Hip thrust', 4, r.mid, 'Banco + barra'),
        ex('Levantamento terra', 3, r.heavy),
        ex('Cadeira adutora', 3, r.light, 'Adutora'),
      ]),
      rest(),
    ],
  }
}

const run = (type, distance, pace = '', notes = '') => ({ rest: false, type, distance, pace, notes })
const runRest = () => ({ rest: true, type: '', distance: 0, pace: '', notes: '' })

export function seedData(profile = {}) {
  const forca = gymBlock('Força', 'Força', '#d4ff3a', { heavy: '4-6', mid: '6-8', light: '8-10' })
  const hip = gymBlock('Hipertrofia', 'Hipertrofia', '#ff8a3d', { heavy: '8-10', mid: '10-12', light: '12-15' })
  const res = gymBlock('Resistência', 'Resistência', '#6ee7ff', { heavy: '12-15', mid: '15-20', light: '20-25' })
  const reg = gymBlock('Regenerativo', 'Regenerativo', '#b693ff', { heavy: '12', mid: '12-15', light: '15' })
  const base = {
    id: uid(), name: 'Base aeróbica', type: 'Base', color: '#6ee7ff',
    days: [runRest(), run('Regenerativo', 5, '6:30'), runRest(), run('Velocidade / Intervalado', 6, '5:00', '6 × 400 m forte / 200 m trote'), runRest(), run('Longão', 12, '6:15'), runRest()],
  }
  const build = {
    id: uid(), name: 'Construção', type: 'Construção', color: '#d4ff3a',
    days: [runRest(), run('Base / Leve', 6, '6:00'), runRest(), run('Resistência / Tempo', 8, '5:20', '3 km aquecimento + 4 km ritmo + 1 km solto'), runRest(), run('Longão', 16, '6:10'), run('Regenerativo', 4, '6:45')],
  }
  return {
    version: 1,
    updatedAt: Date.now(),
    profile: { name: '', sex: 'm', age: '', weight: '', height: '', restHR: '', maxHR: '', neck: '', waist: '', hip: '', activity: 1.55, goal: 'maintain', experience: 'inter', sleep: '', cooper: '', weeklyKm: '', ...profile },
    weights: [],
    gym: { blocks: [forca, hip, res, reg], defaultBlock: hip.id, weekAssign: {} },
    run: { blocks: [base, build], defaultBlock: base.id, weekAssign: {} },
    logs: {},
    diet: defaultDiet(),
  }
}

/* ---------- dieta ---------- */
// IDs fixos nas refeições padrão: contas antigas (sem `diet`) exibem DEFAULT_DIET
// e a primeira edição grava uma cópia com os mesmos IDs (ver ensureDiet).
const meal = (id, name, time) => ({ id, name, time, foods: [] })
export const defaultDiet = () => ({
  meals: [meal('cafe', 'Café da manhã', '07:00'), meal('almoco', 'Almoço', '12:30'), meal('lanche', 'Lanche da tarde', '16:00'), meal('jantar', 'Jantar', '20:00')],
  notes: '',
})
const DEFAULT_DIET = defaultDiet()

/** Número >= 0 ou null (vazio / inválido). */
export const numOrNull = (v) => (v === '' || v == null || !isFinite(+v) ? null : Math.max(0, +v))
/** Gramas de macro: >= 0 com uma casa decimal (assim a soma dos itens exibidos bate com o total). */
export const gramsOrNull = (v) => { const n = numOrNull(v); return n == null ? null : Math.round(n * 10) / 10 }
const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v)
const str = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')

// id vazio ou repetido vira `prefixo + posição` (determinístico: igual na leitura e na escrita)
function uniqId(seen, id, fallback) {
  let v = id && !seen.has(id) ? id : fallback
  while (seen.has(v)) v += '_'
  seen.add(v)
  return v
}

function normalizeFoods(list) {
  const seen = new Set()
  return (Array.isArray(list) ? list : []).filter(isObj).map((f, j) => ({
    id: uniqId(seen, str(f.id), '_f' + j),
    name: str(f.name),
    qty: str(f.qty),
    kcal: numOrNull(f.kcal),
    protein: gramsOrNull(f.protein),
    carbs: gramsOrNull(f.carbs),
    fat: gramsOrNull(f.fat),
  }))
}

/**
 * Normaliza uma dieta vinda de fora (backup editado à mão, nuvem): garante arrays,
 * textos e números válidos. IDs ausentes viram derivados da posição, iguais na
 * leitura (dietOf) e na escrita (ensureDiet). Retorna null se não for um objeto.
 */
export function normalizeDiet(raw) {
  if (!isObj(raw)) return null
  const seen = new Set()
  const meals = (Array.isArray(raw.meals) ? raw.meals : []).filter(isObj).map((m, i) => ({
    id: uniqId(seen, str(m.id), '_m' + i),
    name: str(m.name),
    time: str(m.time),
    foods: normalizeFoods(m.foods),
  }))
  return { meals, notes: str(raw.notes) }
}

/** Dieta para exibição (contas criadas antes da área de dieta não têm `data.diet`). */
export const dietOf = (data) => normalizeDiet(data.diet) || DEFAULT_DIET

/** Garante `d.diet` normalizado no rascunho do update() e o retorna. */
export function ensureDiet(d) {
  d.diet = normalizeDiet(d.diet) || defaultDiet()
  return d.diet
}

const n0 = (v) => (v == null || v === '' || !isFinite(+v) ? 0 : Math.max(0, +v))

/** kcal do alimento: o valor informado ou, se vazio, 4·P + 4·C + 9·G. */
export const macroKcal = (f) => 4 * n0(f.protein) + 4 * n0(f.carbs) + 9 * n0(f.fat)
export const foodKcal = (f) => (f.kcal == null || f.kcal === '' ? macroKcal(f) : n0(f.kcal))

export function mealTotals(m) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  for (const f of m.foods || []) {
    t.kcal += foodKcal(f)
    t.protein += n0(f.protein)
    t.carbs += n0(f.carbs)
    t.fat += n0(f.fat)
  }
  return t
}

export function dietTotals(diet) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  for (const m of diet.meals || []) {
    const x = mealTotals(m)
    for (const k in t) t[k] += x[k]
  }
  return t
}

/** Refeições ordenadas por horário ('HH:MM'); sem horário vão para o fim. */
export const mealsByTime = (diet) => [...(diet.meals || [])].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'))

export function blockFor(area, date) {
  if (!area?.blocks?.length) return null
  const id = area.weekAssign[weekKey(date)] || area.defaultBlock
  return area.blocks.find((b) => b.id === id) || area.blocks[0]
}

/**
 * Exercícios dos blocos de musculação agrupados por músculo (para o card do corpo 3D).
 * Nome repetido em vários blocos vira um item só; o bloco da semana de `date` vem primeiro e
 * dá os dias, cada um com suas séries/reps.
 * Retorna { [muscle]: [{ name, days: [{ day, sets, reps }], blocks, current }] }.
 */
export function exercisesByMuscle(data, date = new Date()) {
  const cur = blockFor(data.gym, date)?.id
  const blocks = [...(data.gym?.blocks || [])].sort((a, b) => (b.id === cur) - (a.id === cur))
  const out = {}
  for (const b of blocks) {
    ;(b.days || []).forEach((day, i) => {
      if (day.rest) return
      for (const ex of day.exercises || []) {
        const name = (ex.name || '').trim()
        if (!name) continue
        for (const m of ex.muscles || []) {
          const list = (out[m] ||= [])
          let e = list.find((x) => x.name.toLowerCase() === name.toLowerCase())
          if (!e) list.push((e = { name, days: [], blocks: [], current: b.id === cur }))
          if (b.id === cur && !e.days.some((x) => x.day === i)) e.days.push({ day: i, sets: ex.sets, reps: ex.reps })
          if (!e.blocks.includes(b.name)) e.blocks.push(b.name)
        }
      }
    })
  }
  for (const list of Object.values(out)) for (const e of list) e.days.sort((a, b) => a.day - b.day)
  return out
}

export function planFor(data, date) {
  const gb = blockFor(data.gym, date)
  const rb = blockFor(data.run, date)
  const i = dow(date)
  return { gymBlock: gb, gym: gb?.days[i], runBlock: rb, run: rb?.days[i] }
}

export const hasGym = (d) => d && !d.rest && d.exercises?.length > 0
export const hasRun = (d) => d && !d.rest && +d.distance > 0

export function gymLogFrom(data, date, extra = {}) {
  const { gymBlock: b, gym } = planFor(data, date)
  const muscles = new Set()
  const sets = {}
  let totalSets = 0
  for (const e of gym?.exercises || []) {
    const s = +e.sets || 3
    totalSets += s
    for (const m of e.muscles || []) { muscles.add(m); sets[m] = (sets[m] || 0) + s }
  }
  const minutes = extra.minutes ?? Math.max(20, Math.round(totalSets * 2.6))
  const met = GYM_MET[b?.type] ?? 5
  return {
    blockId: b?.id, blockName: b?.name, type: b?.type, title: gym?.title,
    muscles: [...muscles], sets, totalSets, minutes, met,
    kcal: Math.round(gymKcal(+data.profile.weight, met, minutes)),
    at: extra.at || new Date(date.getFullYear(), date.getMonth(), date.getDate(), 19).toISOString(),
  }
}

export function runLogFrom(data, date, { distance, minutes, avgHR, type }) {
  const kg = +data.profile.weight
  return {
    type, distance: +distance, minutes: +minutes, avgHR: avgHR ? +avgHR : null,
    kcal: Math.round(runKcal(kg, +distance, +minutes)),
    at: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 7).toISOString(),
  }
}

export function suggestedMinutes(runDay) {
  const p = parsePace(runDay?.pace) || 6.2
  return Math.round((+runDay?.distance || 0) * p)
}

/** Estado de cada músculo para o boneco 3D. */
export function muscleStatus(data, now = new Date()) {
  const res = {}
  const wk = mondayOf(now)
  for (const [k, log] of Object.entries(data.logs || {})) {
    const d = parseYmd(k)
    if (d > now) continue
    const items = []
    if (log.gym) items.push({ at: log.gym.at, muscles: log.gym.muscles || [], rec: RECOVERY_H[log.gym.type] || 48, sets: log.gym.sets || {}, src: log.gym.title })
    if (log.run) items.push({ at: log.run.at, muscles: ['quads', 'hamstrings', 'calves', 'glutes'], rec: RUN_RECOVERY_H[log.run.type] || 24, sets: {}, src: `Corrida ${log.run.distance} km` })
    for (const it of items) {
      const hours = (now - new Date(it.at)) / 36e5
      if (hours < 0) continue
      const amount = Math.max(0, 1 - hours / it.rec)
      for (const m of it.muscles) {
        const cur = res[m] || { level: 'fresh', amount: 0, weekSets: 0, last: null, src: '' }
        if (d >= wk) { cur.weekSets += it.sets[m] || 0; if (cur.level === 'fresh') cur.level = 'week' }
        if (amount > cur.amount) { cur.amount = amount; cur.level = 'recovering'; cur.src = it.src; cur.left = Math.round(it.rec - hours) }
        if (!cur.last || new Date(it.at) > new Date(cur.last)) cur.last = it.at
        res[m] = cur
      }
    }
  }
  return res
}

export function streak(data, from = new Date()) {
  // dias seguidos (para trás) em que o plano foi cumprido; dias de descanso não quebram
  let n = 0
  for (let i = 0; i < 400; i++) {
    const d = addDays(from, -i)
    const k = ymd(d)
    const log = data.logs[k]
    const p = planFor(data, d)
    const planned = hasGym(p.gym) || hasRun(p.run)
    const did = log?.gym || log?.run
    if (did) n++
    else if (planned && i > 0) break
    if (i > 0 && !did && !planned) continue
  }
  return n
}
