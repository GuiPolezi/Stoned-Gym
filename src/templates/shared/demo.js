import { seedData, planFor, hasGym, hasRun, gymLogFrom, runLogFrom, suggestedMinutes } from '../../lib/model'
import { addDays, today, ymd } from '../../lib/dates'

/** Conta de demonstração: plano padrão + 3 semanas de treinos e corridas cumpridos. */
export function demoData() {
  const d = seedData({
    name: 'Marina Costa', sex: 'f', age: 29, weight: 63, height: 167, restHR: 56,
    neck: 32, waist: 70, hip: 96, activity: 1.55, goal: 'perf', experience: 'inter',
  })
  const t = today()
  for (let i = 20; i >= 0; i--) {
    const date = addDays(t, -i)
    const { gym, run } = planFor(d, date)
    const log = {}
    if (hasGym(gym)) log.gym = gymLogFrom(d, date)
    // hoje: só o treino de musculação está feito (a corrida ainda não)
    if (i > 0 && hasRun(run)) log.run = runLogFrom(d, date, { distance: run.distance, minutes: suggestedMinutes(run), avgHR: 152, type: run.type })
    if (log.gym || log.run) d.logs[ymd(date)] = log
  }
  d.weights = [{ date: ymd(addDays(t, -30)), weight: 64 }, { date: ymd(addDays(t, -14)), weight: 63.4 }, { date: ymd(t), weight: 63 }]
  return d
}
