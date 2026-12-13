// Agregações mensais de musculação e corrida (Início, Treinos e Corrida).
import { addDays, monthWeeks, today, ymd } from './dates'
import { hasGym, hasRun, planFor } from './model'
import { RUN_LOAD, vdot } from './calc'

function monthDays(y, m) {
  const out = []
  for (let d = new Date(y, m, 1); d.getMonth() === m; d = addDays(d, 1)) out.push(d)
  return out
}

export function gymMonth(data, y, m) {
  const t = today()
  const days = monthDays(y, m)
  let planned = 0, plannedSoFar = 0
  for (const d of days) if (hasGym(planFor(data, d).gym)) { planned++; if (d <= t) plannedSoFar++ }
  const logs = days.map((d) => data.logs[ymd(d)]?.gym).filter(Boolean)
  const sets = {}
  for (const l of logs) for (const [k, v] of Object.entries(l.sets || {})) sets[k] = (sets[k] || 0) + v
  const weeks = monthWeeks(y, m).map((w, i) => ({ label: 'S' + (i + 1), value: w.filter((d) => d.getMonth() === m && data.logs[ymd(d)]?.gym).length }))
  const elapsedWeeks = Math.max(1, Math.min(days.length, Math.ceil(((y === t.getFullYear() && m === t.getMonth() ? t.getDate() : days.length)) / 7)))
  return {
    count: logs.length, planned, plannedSoFar,
    adherence: plannedSoFar ? (logs.length / plannedSoFar) * 100 : null,
    kcal: logs.reduce((a, l) => a + (l.kcal || 0), 0),
    minutes: logs.reduce((a, l) => a + (l.minutes || 0), 0),
    totalSets: logs.reduce((a, l) => a + (l.totalSets || 0), 0),
    sets, weeks, elapsedWeeks,
  }
}

export function runMonth(data, y, m) {
  const days = monthDays(y, m)
  let plannedKm = 0
  for (const d of days) { const r = planFor(data, d).run; if (hasRun(r)) plannedKm += +r.distance }
  const runs = days.map((d) => ({ date: d, ...data.logs[ymd(d)]?.run })).filter((r) => r.distance)
  const km = runs.reduce((a, r) => a + r.distance, 0)
  const min = runs.reduce((a, r) => a + r.minutes, 0)
  let best = null
  for (const r of runs) { const v = vdot(r.distance, r.minutes); if (v && (!best || v > best.v)) best = { v, run: r } }
  const types = {}
  for (const r of runs) types[r.type] = (types[r.type] || 0) + r.distance
  const load = runs.reduce((a, r) => a + r.distance * (RUN_LOAD[r.type] || 1), 0)
  return {
    runs, km, min, plannedKm, best, types, load,
    kcal: runs.reduce((a, r) => a + (r.kcal || 0), 0),
    pace: km ? min / km : null,
    longest: runs.reduce((a, r) => Math.max(a, r.distance), 0),
    weeks: monthWeeks(y, m).map((w, i) => ({ label: 'S' + (i + 1), value: w.filter((d) => d.getMonth() === m).reduce((a, d) => a + (data.logs[ymd(d)]?.run?.distance || 0), 0) })),
  }
}
