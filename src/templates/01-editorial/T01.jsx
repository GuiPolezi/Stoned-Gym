import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-600.css'
import '@fontsource/dm-mono/latin-400.css'
import '@fontsource/dm-mono/latin-500.css'
import { go as goRoute } from '../shared/routes'
import { CustomEase, ScrollTrigger, gsap, useReducedMotion } from '../shared/motion'
import { skipTo } from '../shared/a11y'
import Legacy from '../shared/Legacy'
import { DAYS, MONTHS, dow, today } from '../../lib/dates'
import Overlay01 from './Overlay01'
import Home01 from './Home01'
import Run01 from './Run01'
import './t01.css'

/*
 * Template 01 — Editorial Cinemático.
 * Lidera: top-design (direção, escala 10:1, um momento-assinatura por tela, coreografia de load).
 * /awwwards: checklist de julgamento e usabilidade (se o efeito atrapalha a leitura, sai).
 * awwwards-animations executa: SplitText com máscara, Lenis no ticker do GSAP, ScrollTrigger once,
 * wipe de papel entre telas (só transform).
 */

CustomEase.create('t1-reveal', '0.16,1,0.3,1')
CustomEase.create('t1-wipe', '0.76,0,0.24,1')

// o Lenis não suaviza onde a roda tem outro dono: modais, canvas do corpo (zoom) e o overlay
const PREVENT = '.modal-bg, .body3d-canvas, .t1-overlay'

export default function T01({ screen }) {
  const reduce = useReducedMotion()
  const [menu, setMenu] = useState(false)
  const lenis = useRef(null)
  const wipe = useRef(null)
  const busy = useRef(false)
  const menuBtn = useRef(null)
  const wipeTl = useRef(null)
  const menuOpen = useRef(false)
  useLayoutEffect(() => { menuOpen.current = menu })
  const t = today()

  // Lenis ligado ao ticker do GSAP (um único relógio); desligado em reduced motion
  useEffect(() => {
    if (reduce) return undefined
    const l = new Lenis({ lerp: 0.12, prevent: (node) => !!node.closest?.(PREVENT) })
    l.on('scroll', ScrollTrigger.update)
    if (menuOpen.current) l.stop() // reduced motion desligado com o menu aberto: nasce parado
    const tick = (time) => l.raf(time * 1000)
    gsap.ticker.add(tick)
    lenis.current = l
    return () => {
      gsap.ticker.remove(tick)
      l.destroy()
      lenis.current = null
    }
  }, [reduce])

  // menu aberto: o fundo não rola
  useEffect(() => {
    if (!menu) return undefined
    lenis.current?.stop()
    const html = document.documentElement, prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => { html.style.overflow = prev; lenis.current?.start() }
  }, [menu])

  // troca de tela: topo, recalcula os gatilhos depois das fontes
  useLayoutEffect(() => {
    lenis.current?.scrollTo(0, { immediate: true, force: true })
    window.scrollTo(0, 0)
    let alive = true
    const refresh = () => { if (alive) ScrollTrigger.refresh() }
    requestAnimationFrame(refresh)
    document.fonts?.ready.then(refresh)
    return () => { alive = false }
  }, [screen])

  // wipe de papel: cobre (400 ms), troca a tela, descobre (400 ms) — só scaleY
  const go = useCallback((to) => {
    setMenu(false)
    if (to === screen || busy.current) return
    if (reduce || !wipe.current) { goRoute({ tpl: '01', screen: to }); return }
    busy.current = true
    const el = wipe.current
    wipeTl.current = gsap.timeline({ onComplete: () => { busy.current = false; wipeTl.current = null } })
      .set(el, { display: 'block', transformOrigin: '50% 100%', scaleY: 0 })
      .to(el, { scaleY: 1, duration: 0.4, ease: 't1-wipe' })
      .add(() => goRoute({ tpl: '01', screen: to }))
      .set(el, { transformOrigin: '50% 0%' }, '+=0.05')
      .to(el, { scaleY: 0, duration: 0.4, ease: 't1-wipe' })
      .set(el, { display: 'none' })
  }, [screen, reduce])

  // saiu do template no meio do wipe (voltar, galeria): a timeline não pode trocar a rota depois
  useEffect(() => () => { wipeTl.current?.kill(); wipeTl.current = null; busy.current = false }, [])

  return (
    <div className="t01">
      <a className="t1-skip" href="#t1-main" onClick={skipTo('t1-main')}>Pular para o conteúdo</a>
      <header className="t1-bar">
        <button type="button" className="t1-word" onClick={() => go('home')} aria-label="Stoned Gym, início">
          Stoned <em>Gym</em>
        </button>
        <div className="t1-bar-r">
          <span className="t1-today">{DAYS[dow(t)]}, {t.getDate()} de {MONTHS[t.getMonth()].toLowerCase()}</span>
          <button
            type="button" ref={menuBtn} className="t1-menubtn" aria-expanded={menu} aria-controls={menu ? 't1-overlay' : undefined}
            onClick={() => setMenu(true)}
          >
            Menu <span aria-hidden="true" className="t1-burger"><i /><i /></span>
          </button>
        </div>
      </header>
      <main id="t1-main" tabIndex={-1} className="t1-main" inert={menu || undefined}>
        {screen === 'home' ? <Home01 go={go} reduce={reduce} />
          : screen === 'run' ? <Run01 reduce={reduce} />
          : <div className="t1-legacy"><Legacy screen={screen} go={go} /></div>}
      </main>
      {/* key: cada abertura é um overlay novo (a prévia do item não sobra da vez anterior) */}
      <Overlay01 key={menu ? 'aberto' : 'fechado'} open={menu} onClose={() => setMenu(false)} screen={screen} go={go} reduce={reduce} />
      <div className="t1-wipe" ref={wipe} aria-hidden="true" />
    </div>
  )
}
