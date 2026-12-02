import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { useTplInfo } from '../shared/info'
import { SCREENS, exitToApp, go as goRoute } from '../shared/routes'
import { gsap, useReducedMotion } from '../shared/motion'
import { useDismiss, useFocusTrap } from '../shared/a11y'
import { Icon, ThemeToggle } from '../../components/ui'

/*
 * Navegação do T05: barra horizontal no topo (substitui a sidebar), dropdowns com as seções de
 * Treinos e Corrida (mais os blocos de musculação), sub-navegação da tela atual e, no celular,
 * uma folha em tela cheia com a mesma árvore. Os 5 itens do menu atual continuam todos aqui.
 */

const DROPDOWN = new Set(['gym', 'run'])

function Dropdown({ id, screen, label, sections, blocks, go, onClose, reduce }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    if (reduce) return undefined
    const tw = gsap.fromTo(ref.current, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.2, ease: 't5-enter' })
    return () => tw.kill()
  }, [reduce])
  const pick = (sec, opts) => { onClose(); go(screen, sec, opts) }
  return (
    <div className="t5-drop" id={id} ref={ref}>
      <div className="t5-drop-col">
        <p className="t5-drop-h">{label}</p>
        <ul>
          {sections.map(([k, l]) => (
            <li key={k}><button type="button" onClick={() => pick(k)}>{l}</button></li>
          ))}
        </ul>
      </div>
      {blocks && (
        <div className="t5-drop-col">
          <p className="t5-drop-h">Blocos da rotina</p>
          <ul>
            {blocks.map((b) => (
              <li key={b.id}>
                <button type="button" onClick={() => pick('blocks', { block: b.id })}>
                  <i className="t5-dot" style={{ '--c': b.color }} aria-hidden="true" />{b.name}
                  {b.type !== b.name && <span className="t5-drop-meta">{b.type}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function Account({ reduce }) {
  const { data, user } = useStore()
  const { demo } = useTplInfo()
  const [open, setOpen] = useState(false)
  const btn = useRef(null)
  const panel = useRef(null)
  useDismiss(panel, open, () => setOpen(false), btn)
  useLayoutEffect(() => {
    if (!open || reduce) return undefined
    const tw = gsap.fromTo(panel.current, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.2, ease: 't5-enter' })
    return () => tw.kill()
  }, [open, reduce])
  const name = data.profile.name || user
  return (
    <div className="t5-account">
      <button ref={btn} type="button" className="t5-avatar" aria-expanded={open} aria-controls={open ? 't5-account' : undefined} onClick={() => setOpen((v) => !v)}>
        <i aria-hidden="true">{name[0]?.toUpperCase()}</i>
        <span className="t5-sr">Conta de {name}</span>
        <Icon name="chev" size={14} className="t5-caret" />
      </button>
      {open && (
        <div className="t5-drop t5-drop-right" id="t5-account" ref={panel}>
          <div className="t5-me"><b>{name}</b><span>{demo ? 'Conta de demonstração' : '@' + user}</span></div>
          <ul>
            <li><button type="button" onClick={() => goRoute({})}>Galeria de templates</button></li>
            <li><button type="button" onClick={exitToApp}>Voltar para o app</button></li>
          </ul>
        </div>
      )}
    </div>
  )
}

/** Folha do celular: a mesma árvore em acordeão, linhas de 56 px. */
function Sheet({ open, onClose, screen, go, sections, blocks }) {
  const ref = useRef(null)
  const [exp, setExp] = useState(screen)
  // antes do useFocusTrap: a limpeza tira o inert antes de o foco voltar ao botão Menu
  // a página por trás não rola enquanto a folha está aberta
  useEffect(() => {
    if (!open) return undefined
    const html = document.documentElement, prev = html.style.overflow
    html.style.overflow = 'hidden'
    // o resto do template fica inerte (aria-modal sozinho não impede foco/leitura por trás)
    const behind = [...(ref.current?.parentElement?.children || [])].filter((n) => n !== ref.current)
    behind.forEach((n) => { n.inert = true })
    // janela virou desktop (a barra mostra o menu de novo): fecha a folha
    const mq = window.matchMedia('(min-width: 861px)')
    const onMq = (e) => { if (e.matches) onClose() }
    mq.addEventListener('change', onMq)
    return () => {
      html.style.overflow = prev
      behind.forEach((n) => { n.inert = false })
      mq.removeEventListener('change', onMq)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps -- onClose estável o bastante
  useFocusTrap(ref, open, onClose)
  if (!open) return null
  const pick = (k, sec, opts) => { onClose(); go(k, sec, opts) }
  return (
    <div className="t5-sheet" role="dialog" aria-modal="true" aria-label="Menu" ref={ref}>
      <div className="t5-sheet-top">
        <span className="t5-brand-txt">STONED <b>GYM</b></span>
        <button type="button" className="t5-iconbtn" onClick={onClose} aria-label="Fechar o menu"><Icon name="x" /></button>
      </div>
      <nav aria-label="Principal">
        <ul className="t5-sheet-list">
          {SCREENS.map(([k, , label]) => (
            <li key={k}>
              <div className="t5-sheet-row">
                <button type="button" className="t5-sheet-item" aria-current={screen === k ? 'page' : undefined} onClick={() => pick(k)}>{label}</button>
                {sections[k] && (
                  <button type="button" className="t5-iconbtn" aria-expanded={exp === k} aria-controls={'t5-sub-' + k} aria-label={'Seções de ' + label} onClick={() => setExp(exp === k ? null : k)}>
                    <Icon name="chev" size={16} className="t5-caret" />
                  </button>
                )}
              </div>
              {sections[k] && exp === k && (
                <ul className="t5-sheet-sub" id={'t5-sub-' + k}>
                  {sections[k].map(([s, l]) => <li key={s}><button type="button" onClick={() => pick(k, s)}>{l}</button></li>)}
                  {k === 'gym' && blocks.map((b) => (
                    <li key={b.id}><button type="button" onClick={() => pick('gym', 'blocks', { block: b.id })}><i className="t5-dot" style={{ '--c': b.color }} aria-hidden="true" />Bloco {b.name}</button></li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </nav>
      <div className="t5-sheet-foot">
        <ThemeToggle label />
        <button type="button" className="btn ghost sm" onClick={() => goRoute({})}>Galeria</button>
        <button type="button" className="btn ghost sm" onClick={exitToApp}>Voltar para o app</button>
      </div>
    </div>
  )
}

export default function Nav05({ screen, section, go, sections }) {
  const { data } = useStore()
  const { demo } = useTplInfo()
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(null) // dropdown aberto ('gym' | 'run')
  const [sheet, setSheet] = useState(false)
  const list = useRef(null)
  const bar = useRef(null)
  const dropRef = useRef(null)
  const caretRefs = useRef({})
  const hoverT = useRef(0)
  const byHover = useRef(false) // aberto pelo hover: o primeiro clique no caret mantém aberto
  useDismiss(dropRef, !!open, () => setOpen(null), () => caretRefs.current[open])

  // indicador do item ativo: desliza só com transform (x + scaleX), 240 ms
  useLayoutEffect(() => {
    const ul = list.current, b = bar.current
    if (!ul || !b) return undefined
    let tw = null
    const place = (dur) => {
      const item = ul.querySelector('[aria-current="page"]')
      if (!item || !item.offsetWidth) return
      // o li é position: relative, então offsetLeft não serve: mede contra a nav
      const x = item.getBoundingClientRect().left - b.parentElement.getBoundingClientRect().left
      tw?.kill()
      tw = gsap.to(b, { x, scaleX: item.offsetWidth / 100, opacity: 1, duration: dur, ease: 't5-move' })
    }
    place(reduce || !b.dataset.ready ? 0 : 0.24)
    b.dataset.ready = '1'
    // fontes e largura da janela mudam a largura dos itens: reposiciona sem animar
    let alive = true
    document.fonts?.ready.then(() => { if (alive) place(0) })
    const onResize = () => place(0)
    window.addEventListener('resize', onResize)
    return () => { alive = false; tw?.kill(); window.removeEventListener('resize', onResize) }
  }, [screen, reduce])

  const fine = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches
  const enter = (k) => { if (!fine() || !DROPDOWN.has(k)) return; clearTimeout(hoverT.current); hoverT.current = setTimeout(() => { byHover.current = true; setOpen(k) }, 80) }
  const leave = () => { if (!fine()) return; clearTimeout(hoverT.current); hoverT.current = setTimeout(() => setOpen(null), 160) }
  const subs = sections[screen]

  return (
    <>
    <header className="t5-top">
      <div className="t5-bar">
        <button type="button" className="t5-brand" onClick={() => go('home')} aria-label="Stoned Gym, início">
          <span className="t5-brand-txt">STONED <b>GYM</b></span>
        </button>
        <nav className="t5-nav" aria-label="Principal">
          <ul ref={list}>
            {SCREENS.map(([k, , label]) => (
              <li key={k} onPointerEnter={() => enter(k)} onPointerLeave={leave}>
                <button type="button" className="t5-item" aria-current={screen === k ? 'page' : undefined} onClick={() => go(k)}>{label}</button>
                {DROPDOWN.has(k) && (
                  <button
                    type="button" className="t5-caretbtn" ref={(el) => { caretRefs.current[k] = el }}
                    aria-expanded={open === k} aria-controls={open === k ? 't5-drop-' + k : undefined} aria-label={'Seções de ' + label}
                    onClick={() => { const keep = open === k && byHover.current; byHover.current = false; setOpen(open === k && !keep ? null : k) }}
                    onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); byHover.current = false; setOpen(k); requestAnimationFrame(() => document.querySelector(`#t5-drop-${k} button`)?.focus()) } }}
                  >
                    <Icon name="chev" size={14} className="t5-caret" />
                  </button>
                )}
                {open === k && (
                  <div ref={dropRef}>
                    <Dropdown id={'t5-drop-' + k} screen={k} label={label} sections={sections[k]} blocks={k === 'gym' ? data.gym.blocks : null} go={go} onClose={() => setOpen(null)} reduce={reduce} />
                  </div>
                )}
              </li>
            ))}
          </ul>
          <span className="t5-ind" ref={bar} aria-hidden="true" />
        </nav>
        <div className="t5-tools">
          <span className="t5-status" title="Nos templates, nada do que você fizer é salvo">{demo ? 'Demonstração' : 'Prévia'} · nada é salvo</span>
          <ThemeToggle />
          <Account reduce={reduce} />
        </div>
        <button type="button" className="t5-menubtn" aria-expanded={sheet} onClick={() => setSheet(true)}>Menu</button>
      </div>
      {subs && (
        <nav className="t5-sub" aria-label={'Seções de ' + SCREENS.find(([k]) => k === screen)[2]}>
          <ul>
            {subs.map(([k, l]) => (
              <li key={k}><button type="button" aria-current={section === k ? 'location' : undefined} onClick={() => go(screen, k)}>{l}</button></li>
            ))}
          </ul>
        </nav>
      )}
    </header>
    {/* fora do header: o backdrop-filter dele prenderia o position: fixed da folha */}
    <Sheet open={sheet} onClose={() => setSheet(false)} screen={screen} go={go} sections={sections} blocks={data.gym.blocks} />
    </>
  )
}
