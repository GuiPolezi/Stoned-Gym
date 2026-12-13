import { useCallback, useState } from 'react'
import { Icon } from '../ui'
import { useDismiss } from './shared'

/**
 * Barra do bloco selecionado: nome (+ selo "padrão"), informações da área por `children` e as ações
 * (Tornar padrão · Editar · Duplicar · Excluir) — com rótulo no desktop com mouse, no menu "⋯" ≤1100px ou sem hover.
 */
export default function BlockBar({ block, isDefault, onDefault, onEdit, onDup, onDelete, children }) {
  const [menu, setMenu] = useState(false)
  const close = useCallback(() => setMenu(false), [])
  useDismiss(menu, '.tr-bmenu', close)
  const act = (fn) => () => { setMenu(false); fn() }

  const acts = (
    <>
      {!isDefault && <button type="button" role="menuitem" onClick={act(onDefault)}><Icon name="target" size={15} /><span>Tornar padrão</span></button>}
      <button type="button" role="menuitem" onClick={act(onEdit)}><Icon name="edit" size={15} /><span>Editar</span></button>
      <button type="button" role="menuitem" onClick={act(onDup)}><Icon name="copy" size={15} /><span>Duplicar</span></button>
      <button type="button" role="menuitem" className="del" onClick={act(onDelete)}><Icon name="trash" size={15} /><span>Excluir</span></button>
    </>
  )

  return (
    <div className="tr-blockbar tr-c h-anim" style={{ '--c': block.color }}>
      <div className="tr-bb-info">
        <h3>{block.name}{isDefault && <span className="tr-bb-def">padrão</span>}</h3>
        {children}
      </div>
      <div className="tr-bmenu">
        <div className="tr-bb-acts" role="group" aria-label="Ações do bloco">{acts}</div>
        <button type="button" className="tr-bb-more" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-haspopup="menu" aria-label={'Ações do bloco ' + block.name}>
          <Icon name={menu ? 'x' : 'more'} size={menu ? 16 : 20} stroke={menu ? 1.8 : 2.6} />
        </button>
        {menu && <div className="tr-menu" role="menu" aria-label={'Ações do bloco ' + block.name}>{acts}</div>}
      </div>
    </div>
  )
}
