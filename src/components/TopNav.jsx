import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { Icon, ThemeToggle } from './ui'

// tamanhos da lista (px): normal, item focado e itens recolhidos durante o foco
const BASE = 17
const BIG = 30
const SMALL = 13
const ROW = 1.3 // altura da linha = fonte × ROW

/**
 * Menu fixo no topo (todas as páginas): à esquerda a página atual; à direita a marca, tema e sair,
 * e embaixo a lista de páginas. Ao focar (mouse/teclado) um item, ele cresce e os outros recolhem.
 * Fora da Home, ao rolar a lista recolhe e mostra só a página atual (expande de novo no hover).
 * No celular a lista abre por um botão.
 */
export default function TopNav({ nav, page, onGo, locked, user, onLogout,/* status */}) {
  const root = useRef(null)
  const list = useRef(null)
  const burger = useRef(null)
  const [hover, setHover] = useState(null) // índice focado
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false) // celular
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 860px)').matches)
  const first = useRef(true) // 1ª pintura: aplica o estado sem animar
  // trocou de página: fecha o menu do celular e solta o foco (ajuste durante o render, sem efeito)
  const [shownPage, setShownPage] = useState(page)
  if (shownPage !== page) {
    setShownPage(page)
    setOpen(false)
    setHover(null)
  }
  const active = Math.max(0, nav.findIndex(([k]) => k === page))
  const compact = !mobile && scrolled && page !== 'home' && hover === null
  const hidden = mobile && !open

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 860px)')
    const onMq = () => { setMobile(mq.matches); setOpen(false) }
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    mq.addEventListener('change', onMq)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { mq.removeEventListener('change', onMq); window.removeEventListener('scroll', onScroll) }
  }, [])


  // um único lugar decide o tamanho/visibilidade de cada item; o GSAP só anima até lá
  useLayoutEffect(() => {
    const rows = [...list.current.children]
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = still || first.current ? 0 : 0.45
    first.current = false
    const ctx = gsap.context(() => {
      rows.forEach((row, i) => {
        const shown = !hidden && (!compact || i === active)
        const size = hover === null ? BASE : i === hover ? BIG : SMALL
        gsap.to(row, { height: shown ? size * ROW : 0, opacity: shown ? (hover === null || i === hover ? 1 : 0.45) : 0, duration, ease: 'power3.out', overwrite: 'auto' })
        gsap.to(row.firstChild, { fontSize: size, duration, ease: 'power3.out', overwrite: 'auto' })
      })
      // vidro atrás da página atual (esquerda) quando o conteúdo rola por baixo dela;
      // no celular o crumb e a marca ficam perto demais: uma faixa de vidro de ponta a ponta cobre os dois
      gsap.to('.tn-left-glass', { opacity: scrolled && !mobile ? 1 : 0, duration: duration && 0.3, overwrite: 'auto' })
      gsap.to('.tn-band', { opacity: scrolled && mobile ? 1 : 0, duration: duration && 0.3, overwrite: 'auto' })
      gsap.to('.tn-right > .tn-glass', { opacity: compact || (mobile && open) || (scrolled && page !== 'home' && hover !== null) ? 1 : 0, duration: duration && 0.3, overwrite: 'auto' })
    }, root)
    return () => ctx.kill() // kill, não revert: a próxima rodada parte do estado atual
  }, [hover, compact, hidden, active, mobile, open, scrolled, page])

  const leave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setHover(null)
  }

  return (
    <header className="topnav" ref={root}>
      <span className="tn-band" aria-hidden="true" />
      <div className="tn-left">
        <span className="tn-glass tn-left-glass" aria-hidden="true" />
        <span className="tn-crumb">{locked ? 'Primeiro passo' : nav[active][1]}</span>
       {/*
        {status} 
       */}
      </div>
      <div className="tn-right" onMouseLeave={() => setHover(null)} onBlur={leave}>
        <span className="tn-glass" aria-hidden="true" />
        <div className="tn-bar">
          <span className="tn-brand">Stoned <b>Gym</b></span>
          <i className="tn-line" aria-hidden="true" />
          <ThemeToggle className="tn-btn" />
          <button type="button" className="icon-btn tn-btn tn-logout" onClick={onLogout} title={`Sair (@${user})`} aria-label="Sair">
            <Icon name="logout" size={13} />
          </button>
          <button type="button" ref={burger} className="icon-btn tn-btn tn-burger" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="tn-list" aria-label={open ? 'Fechar menu' : 'Abrir menu'}>
            <Icon name={open ? 'x' : 'menu'} size={14} />
          </button>
        </div>
        <nav id="tn-list" className={'tn-list' + (hover !== null ? ' hovering' : '')} ref={list} aria-label="Páginas">
          {nav.map(([k, label], i) => (
            <div className="tn-row" key={k} inert={hidden || (compact && i !== active)}>
              <button
                type="button"
                className={'tn-item' + (i === active && !locked ? ' on' : '')}
                aria-current={i === active && !locked ? 'page' : undefined}
                disabled={locked}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onClick={() => {
                  // celular: a lista fecha e fica inert ao trocar de página; o foco não pode cair no <body>
                  if (mobile && k !== page) burger.current?.focus()
                  onGo(k)
                }}
              >{label}</button>
            </div>
          ))}
        </nav>
      </div>
    </header>
  )
}
