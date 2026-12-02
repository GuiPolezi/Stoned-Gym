import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap } from '../shared/a11y'
import { gsap } from '../shared/motion'

/*
 * Paleta de comandos (Ctrl/⌘+K): a navegação principal do T04.
 * Padrão ARIA combobox + listbox: o foco fica no campo, a opção ativa vai em
 * aria-activedescendant; ↑↓ andam (com volta), Enter executa, Esc fecha e devolve o foco.
 * Entrada em steps(4): o painel "bate" em quatro quadros, como um tique de relógio.
 */

const norm = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export default function Command04({ commands, onClose, reduce }) {
  const ref = useRef(null)
  const listRef = useRef(null)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  useFocusTrap(ref, true, onClose, 'input')

  const list = useMemo(() => {
    const n = norm(q.trim())
    return n ? commands.filter((c) => norm(`${c.group} ${c.label} ${c.hint || ''}`).includes(n)) : commands
  }, [q, commands])
  const cur = list.length ? Math.min(active, list.length - 1) : -1
  const curId = cur >= 0 ? `t4-cmd-${list[cur].id}` : undefined

  useLayoutEffect(() => {
    if (reduce || !ref.current) return undefined
    const tw = gsap.fromTo(ref.current, { y: -16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.16, ease: 'steps(4)' })
    return () => tw.progress(1).kill()
  }, [reduce])

  // a opção ativa sempre visível na lista
  useLayoutEffect(() => {
    if (curId) document.getElementById(curId)?.scrollIntoView({ block: 'nearest' })
  }, [curId])

  const run = (c) => { onClose(); c.run() }
  const onKey = (e) => {
    if (!list.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((cur + 1) % list.length) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((cur - 1 + list.length) % list.length) }
    else if (e.key === 'Home' && e.ctrlKey) { e.preventDefault(); setActive(0) }
    else if (e.key === 'End' && e.ctrlKey) { e.preventDefault(); setActive(list.length - 1) }
    else if (e.key === 'Enter') { e.preventDefault(); run(list[cur]) }
  }

  return createPortal(
    <div className="t4-cmd-bg" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="t4-cmd" role="dialog" aria-modal="true" aria-label="Comandos" ref={ref}>
        <div className="t4-cmd-head">
          <label htmlFor="t4-cmd-in" className="t4-cmd-k">Comando</label>
          <input
            id="t4-cmd-in" type="text" autoComplete="off" spellCheck="false"
            role="combobox" aria-expanded="true" aria-controls="t4-cmd-list" aria-autocomplete="list"
            aria-activedescendant={curId} placeholder="Ir para, marcar, abrir…"
            value={q} onChange={(e) => { setQ(e.target.value); setActive(0) }} onKeyDown={onKey}
          />
          <button type="button" className="t4-cmd-esc" onClick={onClose} aria-label="Fechar comandos">Esc</button>
        </div>
        <ul id="t4-cmd-list" role="listbox" aria-label="Comandos" ref={listRef} className="t4-cmd-list">
          {list.map((c, i) => {
            const head = i === 0 || list[i - 1].group !== c.group
            return (
              <Fragment key={c.id}>
                {head && <li role="presentation" className="t4-cmd-group" aria-hidden="true">{c.group}</li>}
                <li
                  id={`t4-cmd-${c.id}`} role="option" aria-selected={i === cur}
                  className="t4-cmd-opt" onPointerMove={() => i !== cur && setActive(i)}
                  onPointerDown={(e) => e.preventDefault()} onClick={() => run(c)}
                >
                  <span className="t4-cmd-label">{c.label}</span>
                  {c.hint && <span className="t4-cmd-hint">{c.hint}</span>}
                </li>
              </Fragment>
            )
          })}
        </ul>
        <p className="t4-cmd-foot" role="status">
          {list.length ? `${list.length} ${list.length === 1 ? 'comando' : 'comandos'} · ↑↓ escolhe · Enter executa` : `Nada para "${q}".`}
        </p>
      </div>
    </div>,
    document.body,
  )
}
