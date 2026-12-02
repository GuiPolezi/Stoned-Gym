import { useLayoutEffect, useSyncExternalStore } from 'react'
import gsap from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { Flip } from 'gsap/Flip'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CustomEase } from 'gsap/CustomEase'

/*
 * Motion compartilhado dos templates: um único motor (GSAP) e plugins que já vêm no pacote gsap.
 * Reduced motion segue a build-awwwards: estado final imediato (nada de "encurtar para 0,01 ms").
 */
gsap.registerPlugin(SplitText, Flip, ScrollTrigger, CustomEase)

export { gsap, SplitText, Flip, ScrollTrigger, CustomEase }

export const REDUCE = '(prefers-reduced-motion: reduce)'

const mq = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(REDUCE) : null)
export const prefersReduced = () => !!mq()?.matches

function subscribe(cb) {
  const m = mq()
  m?.addEventListener('change', cb)
  return () => m?.removeEventListener('change', cb)
}
/** true quando o sistema pede menos movimento (reage à mudança sem recarregar). */
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, prefersReduced, () => false)
}

/**
 * Animações de um componente com limpeza completa: `setup({ q, reduce })` roda dentro de um
 * gsap.matchMedia (refeito quando o reduced motion muda) e tudo é revertido no unmount.
 * q = seletor restrito ao container (não pega elementos de outros templates).
 */
export function useMotion(ref, setup, deps = []) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const q = gsap.utils.selector(el)
    const mm = gsap.matchMedia()
    mm.add({ reduce: REDUCE, motion: '(prefers-reduced-motion: no-preference)' }, (ctx) => {
      return setup({ q, el, reduce: !!ctx.conditions.reduce })
    })
    return () => mm.revert()
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps -- deps definidos por quem chama
}

/** Recalcula os ScrollTriggers depois das fontes (mudam a altura do texto) e a cada troca de tela. */
export function refreshAfterFonts() {
  if (typeof document === 'undefined') return
  const run = () => ScrollTrigger.refresh()
  if (document.fonts?.ready) document.fonts.ready.then(run)
  else run()
}

/** Primeira vez desta tela nesta aba? (reveal só na primeira visita; sem storage, sempre "sim") */
export function firstVisit(key) {
  try {
    const k = 'sg:tpl-seen:' + key
    if (sessionStorage.getItem(k)) return false
    sessionStorage.setItem(k, '1')
  } catch { /* storage bloqueado: anima sempre */ }
  return true
}
