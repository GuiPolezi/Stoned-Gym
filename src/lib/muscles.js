export const MUSCLES = {
  chest: { label: 'Peitoral', side: 'front' },
  shoulders: { label: 'Ombros', side: 'both' },
  biceps: { label: 'Bíceps', side: 'front' },
  triceps: { label: 'Tríceps', side: 'back' },
  forearms: { label: 'Antebraços', side: 'both' },
  abs: { label: 'Abdômen', side: 'front' },
  obliques: { label: 'Oblíquos', side: 'front' },
  traps: { label: 'Trapézio', side: 'back' },
  lats: { label: 'Dorsais', side: 'back' },
  lowerback: { label: 'Lombar', side: 'back' },
  glutes: { label: 'Glúteos', side: 'back' },
  quads: { label: 'Quadríceps', side: 'front' },
  hamstrings: { label: 'Posterior de coxa', side: 'back' },
  adductors: { label: 'Adutores', side: 'front' },
  calves: { label: 'Panturrilhas', side: 'back' },
}
export const MUSCLE_KEYS = Object.keys(MUSCLES)

const RULES = [
  [/terra|deadlift/i, ['hamstrings', 'glutes', 'lowerback', 'traps', 'forearms']],
  [/stiff|rdl|flexora|good ?morning|n[oó]rdic/i, ['hamstrings', 'glutes']],
  [/agach|squat|hack|leg ?press|afundo|passada|lunge|b[uú]lgar|extensora|sissy|step ?up/i, ['quads', 'glutes']],
  [/supino|crucifix|peck|voador|chest|flex[aã]o de bra|push ?up|cross ?over/i, ['chest', 'triceps', 'shoulders']],
  [/desenvolv|eleva[cç][aã]o lateral|lateral raise|frontal|militar|arnold|face ?pull|remada alta/i, ['shoulders']],
  [/rosca|b[ií]ceps|curl/i, ['biceps', 'forearms']],
  [/tr[ií]ceps|testa|franc[eê]s|corda|mergulho|paralela|dips|pulley/i, ['triceps']],
  [/puxada|pulldown|barra fixa|pull ?up|chin ?up|remada|row|serrote|pullover/i, ['lats', 'biceps']],
  [/encolh|shrug|trap[eé]zio/i, ['traps']],
  [/panturr|g[eê]meos|calf|s[oó]leo/i, ['calves']],
  [/abdu[cç]|gl[uú]teo|hip thrust|eleva[cç][aã]o p[eé]lvica|coice|kickback|ponte/i, ['glutes']],
  [/adutor|adu[cç][aã]o/i, ['adductors']],
  [/abdom|crunch|prancha|plank|infra|canivete|ab ?wheel/i, ['abs']],
  [/obl[ií]q|russian|lenhador|woodchop/i, ['obliques', 'abs']],
  [/lombar|hiperext|superman|banco romano/i, ['lowerback']],
  [/antebra|punho|wrist|farmer/i, ['forearms']],
  [/burpee|kettlebell|swing|clean|snatch|thruster/i, ['quads', 'glutes', 'shoulders', 'abs']],
]

export function detectMuscles(name = '') {
  const set = new Set()
  for (const [re, ms] of RULES) if (re.test(name)) ms.forEach((m) => set.add(m))
  return [...set]
}

/** Horas de recuperação de referência por tipo de treino. */
export const RECOVERY_H = {
  Força: 72,
  Hipertrofia: 60,
  Resistência: 48,
  Funcional: 48,
  Regenerativo: 24,
}
