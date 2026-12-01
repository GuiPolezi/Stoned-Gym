/*
 * Tema claro/escuro.
 * - A escolha fica no localStorage deste navegador (`sg:theme`), não nos dados do usuário:
 *   é preferência do dispositivo, vale também na tela de login.
 * - Sem escolha salva, segue a preferência do sistema (prefers-color-scheme) e acompanha mudanças.
 * - O tema é aplicado como `data-theme` no <html>; os tokens ficam em styles.css.
 *   O index.html tem um script inline equivalente a `initialTheme()` para evitar "piscar" no carregamento.
 */
import { useSyncExternalStore } from 'react'

const KEY = 'sg:theme'
const META = { dark: '#07090d', light: '#f4f6f9' }
const listeners = new Set()

function stored() {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

function systemTheme() {
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

let current = stored() || systemTheme()

function apply(t) {
  current = t
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[t])
  listeners.forEach((fn) => fn())
}

export function initTheme() {
  apply(current)
  try {
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
      if (!stored()) apply(systemTheme())
    })
  } catch { /* navegador sem matchMedia */ }
}

export function setTheme(t) {
  try { localStorage.setItem(KEY, t) } catch { /* modo privado: vale só nesta sessão */ }
  apply(t)
}

export function toggleTheme() {
  setTheme(current === 'dark' ? 'light' : 'dark')
}

function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useTheme() {
  return useSyncExternalStore(subscribe, () => current)
}
