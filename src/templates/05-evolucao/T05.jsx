import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { go as goRoute } from '../shared/routes'
import { gsap, CustomEase, useReducedMotion } from '../shared/motion'
import { scrollToSection, skipTo } from '../shared/a11y'
import Legacy from '../shared/Legacy'
import Nav05 from './Nav05'
import Home05 from './Home05'
import Gym05 from './Gym05'
import { weekKey, today } from '../../lib/dates'
import './t05.css'

/*
 * Template 05 — Evolução do sistema atual.
 * Lidera: taste-skill (design-taste-frontend, rota de redesign): mesma stack, conteúdo e identidade;
 * muda tipografia → cor → moldura → estados → componentes. Orquestra: build-awwwards (checklist).
 * Motion: awwwards-animations, só GSAP, com um conjunto único de tokens (--t5-*).
 */

// curvas da taste-skill (motion.md): entrada, UI e deslocamento — as mesmas do CSS (--t5-ease*)
CustomEase.create('t5-enter', '0.22,1,0.36,1')
CustomEase.create('t5-ui', '0.2,0.8,0.2,1')
CustomEase.create('t5-move', '0.65,0,0.35,1')

/** Seções de cada tela: alimentam os dropdowns e a sub-navegação. */
const SECTIONS = {
  home: [['today', 'Hoje'], ['body', 'Corpo'], ['month', 'O mês'], ['calendar', 'Calendário']],
  gym: [['today', 'Treino de hoje'], ['blocks', 'Blocos'], ['weeks', 'Semanas do mês'], ['days', 'Dias da semana'], ['gains', 'Ganhos do mês']],
  run: [['route', 'Percurso do mês'], ['today', 'Hoje'], ['plan', 'Plano da semana'], ['gains', 'Ganhos do mês']],
}
// a tela de Corrida ainda é a atual: as seções são marcadas no DOM dela
const RUN_TARGETS = { route: '.page > .panel:not(.today-strip)', today: '.today-strip', plan: '.planner', gains: '.page > section.section' }

export default function T05({ screen }) {
  const { data } = useStore()
  const reduce = useReducedMotion()
  const [pending, setPending] = useState(null) // seção a rolar depois que a tela renderizar
  const [section, setSection] = useState(null) // última seção escolhida (item ativo da sub-navegação)
  const [gymBlock, setGymBlock] = useState(() => data.gym.weekAssign[weekKey(today())] || data.gym.defaultBlock)
  const main = useRef(null)
  const first = useRef(true)
  const scrolled = useRef(0) // último pedido de rolagem já atendido

  const go = useCallback((to, sec = null, opts = {}) => {
    if (opts.block) setGymBlock(opts.block)
    setSection(sec)
    if (to !== screen) goRoute({ tpl: '05', screen: to })
    if (sec) setPending((p) => ({ to, sec, n: (p?.n || 0) + 1 }))
    else if (to !== screen) window.scrollTo({ top: 0 })
  }, [screen])

  // troca de tela: saída curta já aconteceu no clique; entrada sobe 12px (tokens da taste: 260 ms)
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return undefined }
    if (reduce || !main.current) return undefined
    const tw = gsap.fromTo(main.current, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.26, ease: 't5-enter', clearProps: 'opacity,transform' })
    return () => tw.kill()
  }, [screen, reduce])

  // Corrida (tela atual): marca as seções para os dropdowns e a sub-navegação
  useEffect(() => {
    if (screen !== 'run') return
    for (const [id, sel] of Object.entries(RUN_TARGETS)) {
      const el = main.current?.querySelector(sel)
      if (el) { el.dataset.section = id; el.tabIndex = -1 }
    }
  })

  useEffect(() => {
    if (!pending || pending.to !== screen || scrolled.current === pending.n) return
    scrolled.current = pending.n
    scrollToSection(pending.sec, reduce)
  }, [pending, screen, reduce])

  return (
    <div className="t05">
      <a className="t5-skip" href="#t5-main" onClick={skipTo('t5-main')}>Pular para o conteúdo</a>
      <Nav05 screen={screen} section={section} go={go} sections={SECTIONS} />
      <main id="t5-main" ref={main} tabIndex={-1} className="t5-main">
        {screen === 'home' ? <Home05 go={go} reduce={reduce} />
          : screen === 'gym' ? <Gym05 reduce={reduce} block={gymBlock} setBlock={setGymBlock} />
          : <Legacy screen={screen} go={(k) => go(k)} />}
      </main>
    </div>
  )
}
