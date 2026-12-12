import { useEffect, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { fmt } from '../../lib/calc'

/** Cores de bloco (mesma paleta do Planner da Corrida). */
export const PALETTE = ['#d4ff3a', '#ff8a3d', '#6ee7ff', '#b693ff', '#ff4d6d', '#3dffb5', '#ffd23d']

export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const plural = (n, um, varios) => `${fmt(n)} ${n === 1 ? um : varios}`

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

/**
 * Indicador deslizante (receita do .pf-ind do Perfil): leva `ind` até o item `key` dentro de `box`
 * (itens marcados com data-key). Na faixa com rolagem horizontal, traz o item para a vista.
 */
export function useIndicator(box, ind, key) {
  const placed = useRef(false)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const place = (animate) => {
      const t = el.querySelector(`[data-key="${CSS.escape(String(key))}"]`)
      if (!t || !ind.current) return
      const to = { x: t.offsetLeft, y: t.offsetTop, width: t.offsetWidth, height: t.offsetHeight, opacity: 1 }
      const still = !animate || reduced()
      if (still) gsap.set(ind.current, to)
      else gsap.to(ind.current, { ...to, duration: 0.55, ease: 'expo.out', overwrite: 'auto' })
      if (animate && el.scrollWidth > el.clientWidth) {
        const left = t.offsetLeft - (el.clientWidth - t.offsetWidth) / 2
        el.scrollTo({ left, behavior: still ? 'auto' : 'smooth' })
      }
    }
    place(placed.current)
    placed.current = true
    const ro = new ResizeObserver(() => place(false))
    ro.observe(el)
    return () => ro.disconnect()
  }, [box, ind, key])
}

/** Fecha algo aberto (menu "⋯") ao tocar fora de `selector` ou apertar Esc. */
export function useDismiss(open, selector, close) {
  useEffect(() => {
    if (!open) return
    const out = (e) => { if (!e.target.closest?.(selector)) close() }
    const esc = (e) => { if (e.key === 'Escape') close() }
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc) }
  }, [open, selector, close])
}
