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
  // dieta de exemplo (kcal vazio = calculado pelos macros, como no app)
  const food = (id, name, qty, protein, carbs, fat) => ({ id, name, qty, kcal: null, protein, carbs, fat })
  d.diet = {
    meals: [
      { id: 'cafe', name: 'Café da manhã', time: '07:00', foods: [
        food('f1', 'Ovos mexidos', '3 un', 18.9, 1.1, 14.3),
        food('f2', 'Pão integral', '2 fatias', 6, 24, 2),
        food('f3', 'Mamão papaia', '1/2 un', 0.9, 19, 0.2),
        food('f4', 'Café com leite', '200 ml', 6.4, 9.6, 6.4),
      ] },
      { id: 'almoco', name: 'Almoço', time: '12:30', foods: [
        food('f5', 'Arroz integral', '150 g', 3.9, 38.4, 1.4),
        food('f6', 'Feijão carioca', '1 concha', 4.8, 13.6, 0.5),
        food('f7', 'Peito de frango grelhado', '150 g', 47, 0, 5.4),
        food('f8', 'Salada verde com azeite', '1 prato', 1.5, 4, 9),
      ] },
      { id: 'lanche', name: 'Lanche da tarde', time: '16:00', foods: [
        food('f9', 'Iogurte natural', '170 g', 6.6, 9, 5.4),
        food('f10', 'Banana com aveia', '1 un + 2 col.', 4.6, 37, 2.2),
        food('f11', 'Whey protein', '30 g', 24, 2, 1.5),
      ] },
      { id: 'jantar', name: 'Jantar', time: '20:00', foods: [
        food('f12', 'Batata-doce cozida', '200 g', 2.6, 37, 0.2),
        food('f13', 'Tilápia assada', '150 g', 39, 0, 4.1),
        food('f14', 'Legumes no vapor', '1 xícara', 2.5, 9, 0.4),
      ] },
    ],
    notes: '2,5 L de água por dia · creatina 5 g no café',
  }
  d.weights = [{ date: ymd(addDays(t, -30)), weight: 64 }, { date: ymd(addDays(t, -14)), weight: 63.4 }, { date: ymd(t), weight: 63 }]
  return d
}
