import { useLayoutEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { useTplInfo } from '../shared/info'
import { SCREENS, exitToApp, go as goRoute } from '../shared/routes'
import { useDismiss } from '../shared/a11y'
import { gsap } from '../shared/motion'
import { Icon } from '../../components/ui'

/*
 * Dock flutuante na base: as 5 estações + "•••" (conta, galeria, sair).
 * ←/→ movem o foco entre os itens (Home/End vão às pontas); o item atual tem aria-current.
 * O ponto de luz sob o item atual é o único overshoot do template (t2-pop).
 */
export default function Dock02({ screen, go, reduce }) {
  const { data, user } = useStore()
  const { demo } = useTplInfo()
  const [menu, setMenu] = useState(false)
  const ref = useRef(null)
  const dot = useRef(null)
  const panel = useRef(null)
  const more = useRef(null)
  const first = useRef(true)
  useDismiss(panel, menu, () => setMenu(false), more)

  // o ponto vai até o item atual (só transform)
  useLayoutEffect(() => {
    const nav = ref.current, d = dot.current
    const cur = nav?.querySelector('[aria-current="page"]')
    if (!nav || !d || !cur) return undefined
    const x = cur.offsetLeft + cur.offsetWidth / 2 - d.offsetWidth / 2
    if (first.current || reduce) { first.current = false; gsap.set(d, { x }); return undefined }
    const tw = gsap.to(d, { x, duration: 0.5, ease: 't2-pop' })
    return () => tw.progress(1).kill()
  }, [screen, reduce])

  // o dock muda de largura (resize, rótulos somem em ≤860 px, fontes chegando): o ponto acompanha sem animar
  useLayoutEffect(() => {
    const nav = ref.current, d = dot.current
    if (!nav || !d || typeof ResizeObserver === 'undefined') return undefined
    const place = () => {
      const cur = nav.querySelector('[aria-current="page"]')
      if (cur && !gsap.isTweening(d)) gsap.set(d, { x: cur.offsetLeft + cur.offsetWidth / 2 - d.offsetWidth / 2 })
    }
    const ro = new ResizeObserver(place)
    ro.observe(nav)
    return () => ro.disconnect()
  }, [])

  const onKey = (e) => {
    const items = [...ref.current.querySelectorAll('.t2-dock-item')]
    const i = items.indexOf(document.activeElement)
    if (i < 0) return
    const to = e.key === 'ArrowRight' ? (i + 1) % items.length
      : e.key === 'ArrowLeft' ? (i - 1 + items.length) % items.length
        : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : -1
    if (to < 0) return
    e.preventDefault()
    items[to].focus()
  }

  return (
    <nav className="t2-dock" aria-label="Principal" ref={ref} onKeyDown={onKey}>
      <ul>
        {SCREENS.map(([k, , label, icon]) => (
          <li key={k}>
            <button type="button" className="t2-dock-item" aria-current={screen === k ? 'page' : undefined} onClick={() => go(k)}>
              <Icon name={icon} size={20} aria-hidden="true" />
              <span className="t2-dock-lbl">{label}</span>
            </button>
          </li>
        ))}
        <li className="t2-dock-more">
          <button
            type="button" ref={more} className="t2-dock-item" onClick={() => setMenu((m) => !m)}
            aria-expanded={menu} aria-controls={menu ? 't2-more' : undefined} aria-label="Mais: conta e sair"
          >
            <span aria-hidden="true" className="t2-dots">•••</span>
          </button>
          {menu && (
            <div className="t2-more" id="t2-more" ref={panel}>
              <p className="t2-more-name">{data.profile.name || user}</p>
              <p className="t2-more-sub">{demo ? 'Conta de demonstração' : '@' + user} · prévia, nada é salvo</p>
              <p className="t2-more-sub">O laboratório é sempre escuro, nos dois temas.</p>
              <button type="button" className="t2-link" onClick={() => goRoute({})}>Galeria de templates</button>
              <button type="button" className="t2-link" onClick={exitToApp}>Sair do template</button>
            </div>
          )}
        </li>
      </ul>
      <span className="t2-dock-dot" ref={dot} aria-hidden="true" />
    </nav>
  )
}
