import { RUN_LOAD, RUN_RECOVERY_H, RUN_TYPES } from '../../lib/calc'
import { addDays, today, ymd } from '../../lib/dates'
import { hasRun, planFor, runLogFrom } from '../../lib/model'

/**
 * Tipos de corrida: sigla + zona de intensidade (cor = --pf-zN, a mesma escala das zonas de FC do Perfil).
 * A sigla garante que a cor não é a única pista.
 */
export const RUN_META = {
  Regenerativo: { abbr: 'REG', z: 1 },
  'Base / Leve': { abbr: 'LEV', z: 2 },
  Longão: { abbr: 'LON', z: 2 },
  Fartlek: { abbr: 'FRT', z: 3 },
  'Resistência / Tempo': { abbr: 'TMP', z: 4 },
  Subidas: { abbr: 'SUB', z: 4 },
  'Velocidade / Intervalado': { abbr: 'INT', z: 5 },
  Prova: { abbr: 'PRV', z: 5 },
}
/** Ordem das zonas (para listas e o formulário). */
export const RUN_ORDER = [...RUN_TYPES].sort((a, b) => (RUN_META[a]?.z || 2) - (RUN_META[b]?.z || 2))
export const runMeta = (type) => RUN_META[type] || { abbr: String(type || '—').slice(0, 3).toUpperCase(), z: 2 }
/** Cor do tipo (texto e barra; no claro é a tinta escura da zona). */
export const zColor = (type) => `var(--pf-z${runMeta(type).z})`
export const runLoad = (type) => RUN_LOAD[type] || 1
export const runRecovery = (type) => RUN_RECOVERY_H[type] || 24

/** "5,5" / "5.5" → 5.5 (NaN se inválido). */
export const parseKm = (s) => (String(s ?? '').trim() === '' ? NaN : +String(s).trim().replace(',', '.'))
/** Pace alvo "m:ss" (vazio é válido: sem alvo). */
export const paceOk = (s) => !s || /^\d{1,2}:[0-5]\d$/.test(String(s).trim())

/** Resumo de um bloco de corrida: corridas por semana, km, maior, carga e km por tipo. */
export function runBlockSummary(b) {
  const days = (b?.days || []).filter(hasRun)
  const byType = {}
  for (const d of days) byType[d.type] = (byType[d.type] || 0) + +d.distance
  return {
    runs: days.length,
    km: days.reduce((a, d) => a + +d.distance, 0),
    longest: days.reduce((a, d) => Math.max(a, +d.distance), 0),
    load: days.reduce((a, d) => a + +d.distance * runLoad(d.type), 0),
    byType,
  }
}

/** Km planejados no mês do dia 1 até `until` (inclusive) — "no ritmo" do percurso. */
export function plannedKmSoFar(data, y, m, until = today()) {
  let km = 0
  for (let d = new Date(y, m, 1); d.getMonth() === m && d <= until; d = addDays(d, 1)) {
    const r = planFor(data, d).run
    if (hasRun(r)) km += +r.distance
  }
  return km
}

/** Km planejados de uma lista de dias (ex.: uma semana). */
export const plannedKm = (data, days) => days.reduce((a, d) => { const r = planFor(data, d).run; return a + (hasRun(r) ? +r.distance : 0) }, 0)

/** Grava (ou substitui) a corrida do dia dentro de um update(). Mantém o horário de um registro já existente. */
export function putRunLog(d, date, f) {
  const k = ymd(date)
  d.logs[k] = d.logs[k] || {}
  const prev = d.logs[k].run
  d.logs[k].run = runLogFrom(d, date, f)
  if (prev?.at) d.logs[k].run.at = prev.at
  else if (k === ymd(new Date())) d.logs[k].run.at = new Date().toISOString()
}
/** Apaga a corrida do dia dentro de um update(). */
export function dropRunLog(d, date) {
  const k = ymd(date)
  if (!d.logs[k]) return
  delete d.logs[k].run
  if (!d.logs[k].gym) delete d.logs[k]
}
