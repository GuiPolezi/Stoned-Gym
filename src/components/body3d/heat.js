import * as THREE from 'three'

/*
 * Mapa de calor por volume: séries da semana → cor. Abaixo de 10 séries vai do frio ao ciano,
 * a faixa de referência (10–20 séries/semana) fica em lime e o excesso passa para âmbar e vermelho.
 */
export const HEAT_STOPS = [[0, '#26507a'], [5, '#2fa8ff'], [10, '#c8f53a'], [20, '#c8f53a'], [26, '#ffae3d'], [32, '#ff2d4b']]
export const HEAT_MAX = 32

const stops = HEAT_STOPS.map(([s, c]) => [s, new THREE.Color(c)])

/** Cor do mapa de calor para um número de séries (grava em `out`). */
export function heatColor(sets, out = new THREE.Color()) {
  const s = Math.max(0, Number(sets) || 0)
  for (let i = 1; i < stops.length; i++) {
    const [b, cb] = stops[i]
    if (s <= b) {
      const [a, ca] = stops[i - 1]
      return out.copy(ca).lerp(cb, (s - a) / (b - a))
    }
  }
  return out.copy(stops[stops.length - 1][1])
}

/** Mesmo gradiente em CSS, para a legenda. */
export const HEAT_CSS = `linear-gradient(90deg, ${HEAT_STOPS.map(([s, c]) => `${c} ${((s / HEAT_MAX) * 100).toFixed(1)}%`).join(', ')})`

/** Posição (0–100%) de um número de séries na barra da legenda. */
export const heatPos = (sets) => `${Math.min(100, (sets / HEAT_MAX) * 100).toFixed(1)}%`
