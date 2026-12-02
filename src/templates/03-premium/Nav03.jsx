import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { useTplInfo } from '../shared/info'
import { SCREENS, exitToApp, go as goRoute } from '../shared/routes'
import { Flip } from '../shared/motion'
import { useDismiss } from '../shared/a11y'
import { Icon, ThemeToggle } from '../../components/ui'

/*
 * Pílula no topo (no celular, embaixo): 5 itens e o avatar. O item atual leva uma barra de 2 px
 * sob a palavra (taste) que viaja até o item novo com Flip (240 ms, só transform).
 * Some ao rolar para baixo e volta ao rolar para cima; nunca some com foco dentro ou menu aberto.
 */

const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

export default function Nav03({ screen, go, reduce }) {
  const { data, user } = useStore()
  const { demo } = useTplInfo()
  const [hidden, setHidden] = useState(false)
  const [menu, setMenu] = useState(false)
  const pill = useRef(null)
  const flip = useRef(null)
  const panel = useRef(null)
  const avatar = useRef(null)
  const name = data.profile.name || user || 'Visitante'
  useDismiss(panel, menu, () => setMenu(false), avatar)

  const pick = (k) => {
    if (k === screen) return
    if (!reduce && pill.current) flip.current = Flip.getState(pill.current.querySelector('.t3-ind'))
    go(k)
  }

  // a barra nova nasce no item novo; o Flip a leva do lugar antigo até lá
  useLayoutEffect(() => {
    const st = flip.current
    flip.current = null
    const el = pill.current?.querySelector('.t3-ind')
    if (!st || !el) return undefined
    const tw = Flip.from(st, { targets: el, duration: 0.24, ease: 't3-move', scale: true })
    return () => tw.progress(1).kill()
  }, [screen])

  // o listener de rolagem é criado uma vez: lê o menu por ref
  const menuOpen = useRef(menu)
  useLayoutEffect(() => { menuOpen.current = menu }, [menu])

  // some ao descer, volta ao subir (limiar de 6 px contra tremor do trackpad);
  // com foco de teclado dentro da pílula (ou menu aberto) ela fica, para o foco nunca sumir da tela
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (Math.abs(y - last) < 6) return
      // só o foco de teclado segura a pílula: depois de um clique o botão fica focado e ela pode sumir
      const keep = menuOpen.current || !!pill.current?.matches(':has(:focus-visible)')
      setHidden(!keep && y > last && y > 120)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <>
      <button type="button" className="t3-word" onClick={() => pick('home')} aria-label="Stoned Gym, início">Stoned Gym</button>
      <nav
        aria-label="Principal" ref={pill}
        className={'t3-pill' + (hidden && !menu ? ' is-hidden' : '')}
        onFocusCapture={() => setHidden(false)}
      >
        <ul>
          {SCREENS.map(([k, , label, icon]) => (
            <li key={k}>
              <button type="button" className="t3-item" aria-current={screen === k ? 'page' : undefined} onClick={() => pick(k)}>
                <Icon name={icon} size={20} className="t3-ic" aria-hidden="true" />
                <span className="t3-lbl">{label}</span>
                {screen === k && <span className="t3-ind" data-flip-id="t3-ind" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
        <div className="t3-me">
          <button
            type="button" ref={avatar} className="t3-avatar" onClick={() => setMenu((m) => !m)}
            aria-expanded={menu} aria-controls={menu ? 't3-me-panel' : undefined} aria-label={`Conta de ${name}`}
          >
            {initials(name)}
          </button>
          {menu && (
            <div className="t3-me-panel" id="t3-me-panel" ref={panel}>
              <p className="t3-me-name">{name}</p>
              <p className="t3-me-sub">{demo ? 'Conta de demonstração' : '@' + user}</p>
              <p className="t3-me-note">Prévia do template: nada do que você fizer aqui é salvo.</p>
              <ThemeToggle label className="t3-theme" />
              <button type="button" className="t3-link" onClick={() => goRoute({})}>Galeria de templates</button>
              <button type="button" className="t3-link" onClick={exitToApp}>Sair do template</button>
            </div>
          )}
        </div>
      </nav>
    </>
  )
}
