import { useRef } from 'react'
import { Icon } from '../ui'
import { AREA, useIndicator } from './shared'

/**
 * Abas dos blocos de uma área, com indicador deslizante (GSAP) e "+ Novo bloco".
 * O painel controlado tem id `<pre>-panel` (ver BlockPanel abaixo); ←/→ trocam de aba.
 */
export default function BlockTabs({ area, blocks, sel, curId, defaultId, onSelect, onNew }) {
  const { pre, tabsLabel } = AREA[area]
  const tabs = useRef(null)
  const ind = useRef(null)
  const block = blocks.find((b) => b.id === sel) || blocks[0]
  useIndicator(tabs, ind, block.id)

  const onKey = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!d) return
    e.preventDefault()
    const i = blocks.findIndex((b) => b.id === block.id)
    const n = blocks[(i + d + blocks.length) % blocks.length]
    onSelect(n.id)
    tabs.current.querySelector(`[data-key="${CSS.escape(n.id)}"]`)?.focus()
  }

  return (
    <div className="tr-tabbar h-anim">
      <div className="tr-tabs" ref={tabs} role="tablist" aria-label={tabsLabel} onKeyDown={onKey}>
        <span className="tr-ind tr-c" ref={ind} style={{ '--c': block.color }} aria-hidden="true" />
        {blocks.map((b) => (
          <button key={b.id} data-key={b.id} id={`${pre}-tab-${b.id}`} type="button" role="tab" aria-selected={b.id === block.id} aria-controls={`${pre}-panel`} tabIndex={b.id === block.id ? 0 : -1}
            className={'tr-tab tr-c' + (b.id === block.id ? ' on' : '')} style={{ '--c': b.color }} title={b.name} onClick={() => onSelect(b.id)}>
            <i aria-hidden="true" /><span className="tr-tab-n">{b.name}</span>
            {defaultId === b.id && <em>padrão</em>}
            {b.id === curId && <span className="tr-tab-now" title="Bloco desta semana"><span className="tr-vh">(bloco desta semana)</span></span>}
          </button>
        ))}
      </div>
      <button type="button" className="tr-newblock" onClick={onNew}><Icon name="plus" size={16} /> <span className="tr-nb-t">Novo bloco</span></button>
    </div>
  )
}

/** Painel das abas (role=tabpanel ligado à aba do bloco selecionado). */
export function BlockPanel({ area, blockId, children }) {
  const { pre } = AREA[area]
  return <div id={`${pre}-panel`} role="tabpanel" aria-labelledby={`${pre}-tab-${blockId}`}>{children}</div>
}
