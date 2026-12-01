/*
 * Fórmulas usadas pelo Stoned Gym (todas são ESTIMATIVAS):
 *  - TMB: Mifflin-St Jeor (1990); Katch-McArdle quando há % de gordura
 *  - % gordura: fórmula da Marinha dos EUA (Hodgdon & Beckett), versão métrica
 *  - FC máx: Tanaka (208 − 0,7 × idade), ou valor medido
 *  - VO2máx: razão FCmáx/FCrep (Uth et al., 2004: 15,3 homens / 14,5 mulheres),
 *            teste de Cooper (d − 504,9) / 44,73, e VDOT de Jack Daniels pelas corridas
 *  - Gasto na corrida: equação metabólica do ACSM (VO2 = 0,2·v + 3,5; caminhada 0,1·v + 3,5)
 *  - Gasto na musculação: METs do Compêndio de Atividades Físicas 2024
 */

export const ACTIVITY = [
  { v: 1.2, l: 'Sedentário' },
  { v: 1.375, l: 'Leve (1–3x/semana)' },
  { v: 1.55, l: 'Moderado (3–5x/semana)' },
  { v: 1.725, l: 'Alto (6–7x/semana)' },
  { v: 1.9, l: 'Atleta (2x ao dia)' },
]

export const GOALS = [
  { v: 'cut', l: 'Perder gordura', adj: -0.15 },
  { v: 'maintain', l: 'Manter / saúde', adj: 0 },
  { v: 'bulk', l: 'Ganhar massa', adj: 0.1 },
  { v: 'perf', l: 'Performance', adj: 0.05 },
]

export const GYM_TYPES = ['Força', 'Hipertrofia', 'Resistência', 'Funcional', 'Regenerativo']
/** METs do Compêndio 2024 (códigos 02050, 02052, 02055, 02054) */
export const GYM_MET = { Força: 5.0, Hipertrofia: 6.0, Resistência: 5.8, Funcional: 6.0, Regenerativo: 3.5 }

export const RUN_TYPES = ['Regenerativo', 'Base / Leve', 'Longão', 'Resistência / Tempo', 'Velocidade / Intervalado', 'Fartlek', 'Subidas', 'Prova']
export const RUN_LOAD = { Regenerativo: 0.6, 'Base / Leve': 0.8, Longão: 1.1, 'Resistência / Tempo': 1.3, 'Velocidade / Intervalado': 1.5, Fartlek: 1.2, Subidas: 1.4, Prova: 1.6 }
export const RUN_RECOVERY_H = { Regenerativo: 12, 'Base / Leve': 18, Longão: 48, 'Resistência / Tempo': 36, 'Velocidade / Intervalado': 36, Fartlek: 30, Subidas: 40, Prova: 72 }

const num = (v) => (v === '' || v == null || isNaN(+v) ? null : +v)

export function bmi(p) {
  const w = num(p.weight), h = num(p.height)
  if (!w || !h) return null
  return w / (h / 100) ** 2
}
export function bmiLabel(v) {
  if (v == null) return '—'
  if (v < 18.5) return 'Abaixo do peso'
  if (v < 25) return 'Normal'
  if (v < 30) return 'Sobrepeso'
  return 'Obesidade'
}

export function bodyFatNavy(p) {
  const h = num(p.height), w = num(p.waist), n = num(p.neck), hip = num(p.hip)
  if (!h || !w || !n) return null
  let bf
  if (p.sex === 'f') {
    if (!hip) return null
    const v = w + hip - n
    if (v <= 0) return null
    bf = 495 / (1.29579 - 0.35004 * Math.log10(v) + 0.221 * Math.log10(h)) - 450
  } else {
    const v = w - n
    if (v <= 0) return null
    bf = 495 / (1.0324 - 0.19077 * Math.log10(v) + 0.15456 * Math.log10(h)) - 450
  }
  return bf > 2 && bf < 70 ? bf : null
}

export function bmrMifflin(p) {
  const w = num(p.weight), h = num(p.height), a = num(p.age)
  if (!w || !h || !a) return null
  return 10 * w + 6.25 * h - 5 * a + (p.sex === 'f' ? -161 : 5)
}
export const bmrKatch = (weight, bf) => 370 + 21.6 * weight * (1 - bf / 100)

export function bmr(p) {
  const bf = bodyFatNavy(p)
  if (bf != null && num(p.weight)) return { value: bmrKatch(+p.weight, bf), method: 'Katch-McArdle' }
  const m = bmrMifflin(p)
  return m ? { value: m, method: 'Mifflin-St Jeor' } : null
}

export function tdee(p) {
  const b = bmr(p)
  if (!b) return null
  return b.value * (num(p.activity) || 1.55)
}

export function calorieTarget(p) {
  const t = tdee(p)
  if (!t) return null
  const g = GOALS.find((x) => x.v === p.goal) || GOALS[1]
  return t * (1 + g.adj)
}

export const hrMax = (p) => num(p.maxHR) || (num(p.age) ? Math.round(208 - 0.7 * +p.age) : null)

export function hrZones(p) {
  const max = hrMax(p)
  if (!max) return []
  const rest = num(p.restHR)
  const names = ['Recuperação', 'Aeróbico leve', 'Aeróbico', 'Limiar', 'VO₂máx']
  return [[0.5, 0.6], [0.6, 0.7], [0.7, 0.8], [0.8, 0.9], [0.9, 1]].map(([a, b], i) => ({
    z: i + 1,
    name: names[i],
    lo: Math.round(rest ? rest + (max - rest) * a : max * a),
    hi: Math.round(rest ? rest + (max - rest) * b : max * b),
  }))
}

export function vo2Uth(p) {
  const r = num(p.restHR), m = hrMax(p)
  if (!r || !m) return null
  return ((p.sex === 'f' ? 14.5 : 15.3) * m) / r
}
export function vo2Cooper(p) {
  const d = num(p.cooper)
  return d ? (d - 504.9) / 44.73 : null
}

/** VDOT de Jack Daniels a partir de distância (km) e tempo (min). */
export function vdot(distKm, minutes) {
  if (!distKm || !minutes || minutes < 8) return null
  const v = (distKm * 1000) / minutes
  const vo2 = -4.6 + 0.182258 * v + 0.000104 * v * v
  const pct = 0.8 + 0.1894393 * Math.exp(-0.012778 * minutes) + 0.2989558 * Math.exp(-0.1932605 * minutes)
  const r = vo2 / pct
  return r > 15 && r < 90 ? r : null
}

/** Previsão de prova (Riegel): T2 = T1 × (D2/D1)^1,06 */
export const riegel = (d1, t1, d2) => t1 * Math.pow(d2 / d1, 1.06)

/** Gasto calórico bruto da corrida (ACSM) */
export function runKcal(weight, distKm, minutes) {
  if (!weight || !distKm || !minutes) return 0
  const speed = (distKm * 1000) / minutes
  const vo2 = speed >= 134 ? 0.2 * speed + 3.5 : 0.1 * speed + 3.5
  return ((vo2 * weight) / 1000) * 5 * minutes
}

export const gymKcal = (weight, met, minutes) => (weight && minutes ? (met * 3.5 * weight * minutes) / 200 : 0)

export function vo2Class(v, sex) {
  if (v == null) return '—'
  const x = sex === 'f' ? v + 5 : v
  if (x < 35) return 'Baixo'
  if (x < 42) return 'Regular'
  if (x < 50) return 'Bom'
  if (x < 57) return 'Excelente'
  return 'Elite'
}

export function parsePace(s) {
  if (!s) return null
  const m = String(s).trim().match(/^(\d{1,2})(?::(\d{1,2}))?$/)
  if (!m) return null
  return +m[1] + (+m[2] || 0) / 60
}
export function paceStr(minPerKm) {
  if (!minPerKm || !isFinite(minPerKm)) return '—'
  let m = Math.floor(minPerKm), s = Math.round((minPerKm - m) * 60)
  if (s === 60) { m += 1; s = 0 }
  return `${m}:${String(s).padStart(2, '0')}`
}
export function durStr(min) {
  if (!min || !isFinite(min)) return '—'
  const h = Math.floor(min / 60), m = Math.floor(min % 60), s = Math.round((min * 60) % 60)
  return h ? `${h}h${String(m).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}
export function parseDuration(s) {
  if (s == null || s === '') return null
  if (!isNaN(+s)) return +s
  const parts = String(s).split(':').map(Number)
  if (parts.some(isNaN)) return null
  if (parts.length === 3) return parts[0] * 60 + parts[1] + parts[2] / 60
  if (parts.length === 2) return parts[0] + parts[1] / 60
  return null
}

export const fmt = (v, d = 0) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }))
