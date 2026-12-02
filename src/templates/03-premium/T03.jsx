import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import '@fontsource-variable/instrument-sans/wdth.css'
import { go as goRoute } from '../shared/routes'
import { CustomEase, gsap, useReducedMotion } from '../shared/motion'
import { skipTo } from '../shared/a11y'
import Legacy from '../shared/Legacy'
import Nav03 from './Nav03'
import Home03 from './Home03'
import Diet03 from './Diet03'
import './t03.css'

/*
 * Template 03 — Premium Silencioso.
 * Lidera: design-taste-frontend 2.5.1 (interface 90–95% neutra, um acento, hover 150/120 ms,
 * press 90 ms, pesos 400/500, sentence case, sem reveal no scroll). top-design só na tipografia
 * (escala, balance, medida). awwwards-animations em intensidade baixa: Flip do indicador da nav
 * e a entrada única do herói. Exceção documentada: a pílula da nav em vidro (pedido do briefing).
 */

// curvas da taste (motion.md): UI, entrada e deslocamento — nenhuma passa do ponto
CustomEase.create('t3-ui', '0.2,0.8,0.2,1')
CustomEase.create('t3-enter', '0.22,1,0.36,1')
CustomEase.create('t3-move', '0.65,0,0.35,1')

export default function T03({ screen }) {
  const reduce = useReducedMotion()
  const main = useRef(null)
  const first = useRef(true)

  // os modais do app são portais no <body>: a paleta do template vai no <html> enquanto ele está aberto
  useEffect(() => {
    const html = document.documentElement
    html.classList.add('t3-on')
    return () => html.classList.remove('t3-on')
  }, [])

  const go = useCallback((to) => {
    if (to === screen) return
    goRoute({ tpl: '03', screen: to })
    window.scrollTo(0, 0)
  }, [screen])

  // troca de tela: a nova sobe 12 px em 260 ms; a primeira carga fica com a entrada do herói
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return undefined }
    if (reduce || !main.current) return undefined
    const tw = gsap.fromTo(main.current, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.26, ease: 't3-enter', clearProps: 'opacity,transform' })
    return () => tw.progress(1).kill()
  }, [screen, reduce])

  return (
    <div className="t03">
      <a className="t3-skip" href="#t3-main" onClick={skipTo('t3-main')}>Pular para o conteúdo</a>
      <Nav03 screen={screen} go={go} reduce={reduce} />
      <main id="t3-main" ref={main} tabIndex={-1} className="t3-main">
        {screen === 'home' ? <Home03 go={go} reduce={reduce} />
          : screen === 'diet' ? <Diet03 />
          : <div className="t3-legacy"><Legacy screen={screen} go={go} /></div>}
      </main>
    </div>
  )
}
