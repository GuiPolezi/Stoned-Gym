import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import '@fontsource-variable/syne/index.css'
import '@fontsource/figtree/latin-400.css'
import '@fontsource/figtree/latin-600.css'
import '@fontsource/martian-mono/latin-400.css'
import { useStore } from '../../store'
import { gymLogFrom, muscleStatus } from '../../lib/model'
import { today, ymd } from '../../lib/dates'
import { runMonth } from '../../components/Stats'
import { go as goRoute, MODEL_URL } from '../shared/routes'
import { CustomEase, gsap, useReducedMotion } from '../shared/motion'
import { skipTo } from '../shared/a11y'
import Legacy from '../shared/Legacy'
import { createWorld } from './world'
import Dock02 from './Dock02'
import Home02 from './Home02'
import Gym02 from './Gym02'
import Run02 from './Run02'
import './t02.css'

/*
 * Template 02 — Mundo Imersivo 3D. Lidera: motion-pages (câmera em trilho, névoa, sonar,
 * gramática de easing); build-awwwards orquestra (um canvas, poster, fallback HTML completo).
 * A cena nasce uma vez e fica: trocar de rota só move a câmera até a estação da tela, e o HUD
 * se recompõe por cima. Sem WebGL ou com perda de contexto: poster e HUD inteiro. Em reduced motion
 * a cena fica parada (sem voo, sem tempo correndo; redesenha só quando o estado muda).
 */

// gramática de easing (motion-pages): entrada, saída, voo e um único overshoot (indicador do dock)
CustomEase.create('t2-enter', '0.22,1,0.36,1')
CustomEase.create('t2-in', '0,0,0.2,1')
CustomEase.create('t2-out', '0.4,0,1,1')
CustomEase.create('t2-flight', '0.5,0,0.2,1')
CustomEase.create('t2-pop', '0.34,1.56,0.64,1')

const STATION = { home: 'home', gym: 'gym', run: 'run', diet: 'legacy', profile: 'legacy' }

let glOk = null
function hasWebGL() {
  if (glOk !== null) return glOk
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl')
    glOk = !!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { glOk = false }
  return glOk
}

/** Estado muscular e corrida do mês, recalculados só quando os dados mudam. */
function useDerived(data) {
  const status = useMemo(() => muscleStatus(data), [data])
  const rm = useMemo(() => { const t = today(); return runMonth(data, t.getFullYear(), t.getMonth()) }, [data])
  return { status, rm }
}

export default function T02({ screen }) {
  const { data, update } = useStore()
  const reduce = useReducedMotion()
  const stage = useRef(null)
  const hud = useRef(null)
  const first = useRef(true)
  const [world, setWorld] = useState(null)
  const [editing, setEditing] = useState(false) // Treinos com o planejador atual aberto
  const [mode, setMode] = useState(() => (hasWebGL() ? 'loading' : 'poster')) // loading | live | simplified | poster
  const { status, rm } = useDerived(data)
  const runProg = rm.plannedKm >= 0.5 ? Math.min(1, rm.km / rm.plannedKm) : 0
  const sex = data.profile.sex

  useEffect(() => {
    const html = document.documentElement
    html.classList.add('t2-on')
    return () => html.classList.remove('t2-on')
  }, [])

  // a cena: criada uma vez (refeita só se o reduced motion mudar), liberada no unmount
  const initial = useRef({ sex, screen })
  // cada mundo nasce num <canvas> novo: o dispose força a perda do contexto do anterior, e um
  // contexto perdido não volta (recriar no mesmo canvas cairia direto no poster)
  useEffect(() => {
    if (mode === 'poster' || !stage.current) return undefined
    const el = document.createElement('canvas')
    el.className = 't2-canvas'
    stage.current.prepend(el)
    const w = createWorld(el, {
      still: reduce, modelUrl: MODEL_URL, sex: initial.current.sex,
      onLost: () => setMode('poster'),
      onReady: (how) => setMode(how === 'simplified' ? 'simplified' : 'live'),
    })
    if (!w) { el.remove(); queueMicrotask(() => setMode('poster')); return undefined }
    w.setStation(STATION[initial.current.screen] || 'home')
    queueMicrotask(() => setWorld(w))
    if (import.meta.env.DEV) window.__t2world = w
    return () => {
      w.dispose()
      el.remove()
      setWorld(null)
      if (import.meta.env.DEV) { window.__t2LastMemory = w.memory(); delete window.__t2world }
    }
  }, [reduce, mode === 'poster']) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { world?.setStatus(status) }, [world, status])
  useEffect(() => { world?.setRun(runProg) }, [world, runProg])
  useEffect(() => { world?.setSex(sex) }, [world, sex])
  // o editor da rotina é uma tela atual: mesma estação e mesmo véu de Dieta e Perfil
  const station = screen === 'gym' && editing ? 'legacy' : STATION[screen] || 'home'
  useEffect(() => { initial.current.screen = screen; world?.setStation(station) }, [world, screen, station])

  const go = useCallback((to) => {
    if (to === screen) return
    goRoute({ tpl: '02', screen: to })
    window.scrollTo(0, 0)
  }, [screen])

  const toggleGym = useCallback(() => update((d) => {
    const k = ymd(today())
    d.logs[k] = d.logs[k] || {}
    if (d.logs[k].gym) delete d.logs[k].gym
    else d.logs[k].gym = gymLogFrom(d, today(), { at: new Date().toISOString() })
    if (!d.logs[k].gym && !d.logs[k].run) delete d.logs[k]
  }), [update])

  // o HUD se recompõe enquanto a câmera voa: entra 16 px de baixo, depois do meio do voo
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return undefined }
    if (reduce || !hud.current) return undefined
    const tw = gsap.fromTo(hud.current, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, ease: 't2-enter', delay: 0.45, clearProps: 'opacity,transform' })
    return () => tw.progress(1).kill()
  }, [screen, reduce])

  const legacy = station === 'legacy'
  return (
    <div className={'t02' + (legacy ? ' is-legacy' : '')}>
      <a className="t2-skip" href="#t2-main" onClick={skipTo('t2-main')}>Pular para o conteúdo</a>
      <div className="t2-stage" aria-hidden="true" ref={stage}>
        {mode === 'poster' && <div className="t2-poster" />}
        <div className="t2-fog" />
      </div>
      {mode === 'loading' && <p className="t2-status" role="status">Montando o laboratório…</p>}
      {mode === 'simplified' && <p className="t2-status" role="status">Modelo anatômico indisponível: corpo simplificado.</p>}

      <header className="t2-top">
        <button type="button" className="t2-word" onClick={() => go('home')} aria-label="Stoned Gym, início">Stoned Gym</button>
        <p className="t2-top-r">Laboratório{mode === 'poster' ? ' · modo sem 3D' : ''}</p>
      </header>

      <main id="t2-main" ref={hud} tabIndex={-1} className="t2-main">
        {screen === 'home' ? <Home02 world={world} status={status} toggleGym={toggleGym} go={go} reduce={reduce} poster={mode === 'poster'} />
          : screen === 'gym' ? <Gym02 world={world} reduce={reduce} onEdit={setEditing} />
          : screen === 'run' ? <Run02 rm={rm} prog={runProg} />
          : <div className="t2-legacy"><Legacy screen={screen} go={go} /></div>}
      </main>

      <Dock02 screen={screen} go={go} reduce={reduce} />
    </div>
  )
}
