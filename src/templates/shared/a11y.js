import { useEffect } from 'react'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Painel modal (menu em tela cheia, folha, paleta de comandos): prende o Tab dentro de `ref`,
 * fecha no Esc e devolve o foco para quem abriu. `initial` = seletor do primeiro foco.
 */
export function useFocusTrap(ref, open, onClose, initial) {
  useEffect(() => {
    if (!open) return undefined
    const el = ref.current
    const opener = document.activeElement
    const items = () => [...el.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null || n === document.activeElement)
    const first = (initial && el.querySelector(initial)) || items()[0]
    first?.focus({ preventScroll: true })
    // no document (não no painel): um clique numa área sem foco joga o foco no body,
    // e o Esc e a prisão do Tab precisam continuar valendo
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); return }
      if (e.key !== 'Tab') return
      const list = items()
      if (!list.length) return
      const a = list[0], z = list[list.length - 1]
      const at = document.activeElement
      if (!el.contains(at)) { e.preventDefault(); (e.shiftKey ? z : a).focus() }
      else if (e.shiftKey && at === a) { e.preventDefault(); z.focus() }
      else if (!e.shiftKey && at === z) { e.preventDefault(); a.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true })
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps -- onClose/initial estáveis o bastante
}

/**
 * Fecha um dropdown ao clicar fora dele ou apertar Esc (o foco volta para o botão).
 * `button` = ref do botão ou função que devolve o elemento (lida só nos eventos).
 */
export function useDismiss(ref, open, onClose, button) {
  useEffect(() => {
    if (!open) return undefined
    const btn = () => (typeof button === 'function' ? button() : button?.current)
    const onDown = (e) => { if (!ref.current?.contains(e.target) && !btn()?.contains(e.target)) onClose() }
    const onKey = (e) => { if (e.key === 'Escape') { onClose(); btn()?.focus() } }
    // Tab para fora do painel e do botão também fecha (relatedTarget = quem recebe o foco)
    const onFocusOut = (e) => {
      const to = e.relatedTarget
      if (to && !ref.current?.contains(to) && !btn()?.contains(to)) onClose()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    document.addEventListener('focusout', onFocusOut)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('focusout', onFocusOut)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * onClick do "Pular para o conteúdo": foca o alvo sem mudar o hash da URL
 * (nas builds estáticas a rota vive no hash, e #id tiraria o usuário do template).
 */
export function skipTo(id) {
  return (e) => {
    e.preventDefault()
    const el = document.getElementById(id)
    if (!el) return
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: 'start' })
  }
}

/** Rola até uma seção da tela (depois do render), respeitando reduced motion. */
export function scrollToSection(id, reduce) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const el = document.querySelector(`[data-section="${id}"]`)
    if (!el) return
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    el.focus?.({ preventScroll: true })
  }))
}
