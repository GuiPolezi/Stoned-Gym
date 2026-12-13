/* Só da musculação. O que a Corrida também usa (PALETTE, reduced, plural, useIndicator, useDismiss…) fica em ../plan/shared.js. */

/** Séries de um dia (exercício sem número conta 3, como no gymLogFrom). */
export const daySets = (day) => (day?.exercises || []).reduce((a, e) => a + (+e.sets || 3), 0)
/** Minutos estimados (mesma regra do gymLogFrom). */
export const dayMinutes = (day) => Math.max(20, Math.round(daySets(day) * 2.6))
/** Dia de treino de verdade: não é descanso e tem exercício. */
export const isTraining = (day) => !!day && !day.rest && day.exercises?.length > 0

/** Resumo do bloco: dias de treino, exercícios e séries por semana. */
export function blockSummary(b) {
  const days = (b?.days || []).filter(isTraining)
  return {
    days: days.length,
    exercises: days.reduce((a, d) => a + d.exercises.length, 0),
    sets: days.reduce((a, d) => a + daySets(d), 0),
  }
}

/** Músculos (únicos) dos exercícios de um dia. */
export const dayMuscles = (day) => [...new Set((day?.exercises || []).flatMap((e) => e.muscles || []))]
