import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { fmt } from '../../lib/calc'
import { MONTHS } from '../../lib/dates'
import { hasGym, hasRun } from '../../lib/model'
import { uid } from '../../lib/storage'
import { useStore } from '../../store'
import { ask, notify } from '../ui'

/** Cores de bloco (musculação e corrida). */
export const PALETTE = ['#d4ff3a', '#ff8a3d', '#6ee7ff', '#b693ff', '#ff4d6d', '#3dffb5', '#ffd23d']

/** Sugestões de fase para blocos de corrida (o tipo é texto livre). */
export const RUN_PHASES = [
  { t: 'Base', d: 'volume leve, quase tudo em z1–z2' },
  { t: 'Construção', d: 'mais km e treinos de ritmo' },
  { t: 'Específico', d: 'ritmo de prova e intervalados' },
  { t: 'Polimento', d: 'menos volume antes da prova' },
  { t: 'Recuperação', d: 'semana leve depois de prova' },
]

export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const plural = (n, um, varios) => `${fmt(n)} ${n === 1 ? um : varios}`

const MON = MONTHS.map((m) => m.slice(0, 3).toLowerCase())
/** "7–13 dez" / "29 dez – 4 jan". */
export const weekRange = (a, b) => (a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${MON[b.getMonth()]}` : `${a.getDate()} ${MON[a.getMonth()]} – ${b.getDate()} ${MON[b.getMonth()]}`)

/**
 * O que muda entre as áreas que usam os componentes de plano ('gym' | 'run'):
 * prefixo dos ids, como reconhecer um dia planejado, o nome da sessão e o dia vazio de um bloco novo.
 */
export const AREA = {
  gym: {
    pre: 'tr', has: hasGym, one: 'treino', many: 'treinos', doneMany: 'feitos', tabsLabel: 'Blocos de treino',
    logsKept: 'Os treinos já marcados como feitos continuam no histórico.',
    emptyDay: () => ({ rest: true, title: 'Descanso', exercises: [] }),
  },
  run: {
    pre: 'rn', has: hasRun, one: 'corrida', many: 'corridas', doneMany: 'feitas', tabsLabel: 'Blocos de corrida',
    logsKept: 'As corridas já registradas continuam no histórico.',
    emptyDay: () => ({ rest: true, type: '', distance: 0, pace: '', notes: '' }),
  },
}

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

/**
 * Operações sobre os blocos de uma área (data[area].blocks): criar/editar, duplicar, excluir (≥ 1 bloco, confirma com
 * ask danger; os logs ficam) e tornar padrão. `setSel` recebe o id do bloco que deve ficar selecionado depois.
 */
export function useBlockOps(area, block, setSel) {
  const { data, update } = useStore()
  const A = data[area]
  const cfg = AREA[area]
  const upBlock = useCallback((fn) => update((d) => { const b = d[area].blocks.find((x) => x.id === block.id); if (b) fn(b, d) }), [update, area, block.id])

  /** `isNew`: cria um bloco com os 7 dias em descanso; senão, aplica os campos ao bloco atual. */
  const save = (f, isNew) => {
    if (isNew) {
      const nb = { id: uid(), ...f, days: Array.from({ length: 7 }, cfg.emptyDay) }
      update((d) => { d[area].blocks.push(nb) })
      setSel(nb.id)
    } else upBlock((b) => Object.assign(b, f))
  }
  const dup = () => {
    const nb = { ...structuredClone(block), id: uid(), name: block.name + ' (cópia)' }
    nb.days.forEach((d) => d.exercises?.forEach((e) => (e.id = uid())))
    update((d) => { d[area].blocks.push(nb) })
    setSel(nb.id)
  }
  /** Devolve true se excluiu. */
  const remove = async () => {
    if (A.blocks.length < 2) { notify('Você precisa ter pelo menos um bloco.'); return false }
    if (!(await ask(`Excluir o bloco "${block.name}"? ${cfg.logsKept}`, { ok: 'Excluir', title: 'Excluir bloco', danger: true }))) return false
    const next = A.blocks.find((b) => b.id !== block.id).id
    update((d) => {
      const a = d[area]
      a.blocks = a.blocks.filter((b) => b.id !== block.id)
      if (a.defaultBlock === block.id) a.defaultBlock = a.blocks[0].id
      for (const k of Object.keys(a.weekAssign)) if (a.weekAssign[k] === block.id) delete a.weekAssign[k]
    })
    setSel(next)
    return true
  }
  const makeDefault = () => update((d) => { d[area].defaultBlock = block.id })
  return { upBlock, save, dup, remove, makeDefault }
}
