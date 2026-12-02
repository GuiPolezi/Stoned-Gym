import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import '@fontsource-variable/anybody/wdth.css'
import '@fontsource/onest/latin-400.css'
import '@fontsource/onest/latin-600.css'
import { useStore } from '../../store'
import { toggleTheme, useTheme } from '../../lib/theme'
import { DAYS_SHORT, MONTHS, dow, today, weekOfMonth, ymd } from '../../lib/dates'
import { exercisesByMuscle, gymLogFrom, hasGym, muscleStatus, planFor } from '../../lib/model'
import { SCREENS, exitToApp, go as goRoute } from '../shared/routes'
import { useTplInfo } from '../shared/info'
import { gsap, useReducedMotion } from '../shared/motion'
import { skipTo } from '../shared/a11y'
import Legacy from '../shared/Legacy'
import Command04 from './Command04'
import Body04 from './Body04'
import Home04 from './Home04'
import Profile04 from './Profile04'
import './t04.css'

/*
 * Template 04 — Experimental Tipográfico. Lidera: awwwards-animations (neo-brutalismo de
 * design-philosophy + text-effects): papel osso, tinta, azul Klein, raio 0, réguas de 2 px,
 * tipografia variável que estica com os dados. Navegação: paleta de comandos (Ctrl/⌘+K) e
 * rótulos nos 4 cantos; no celular, um botão "Comandos" na base.
 * Veto de legibilidade (/awwwards): todo texto cinético tem versão estática com o mesmo conteúdo.
 */

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

export default function T04({ screen }) {
  const { data, user, update } = useStore()
  const { demo } = useTplInfo()
  const reduce = useReducedMotion()
  const theme = useTheme()
  const [cmd, setCmd] = useState(false)
  const [body, setBody] = useState(false)
  const main = useRef(null)
  const first = useRef(true)
  const t = today()
  const name = data.profile.name || user || 'Visitante'
  const mac = isMac()

  useEffect(() => {
    const html = document.documentElement
    html.classList.add('t4-on')
    return () => html.classList.remove('t4-on')
  }, [])

  const go = useCallback((to) => {
    if (to === screen) return
    goRoute({ tpl: '04', screen: to })
    window.scrollTo(0, 0)
  }, [screen])

  const toggleGym = useCallback(() => update((d) => {
    const k = ymd(today())
    d.logs[k] = d.logs[k] || {}
    if (d.logs[k].gym) delete d.logs[k].gym
    else d.logs[k].gym = gymLogFrom(d, today(), { at: new Date().toISOString() })
    if (!d.logs[k].gym && !d.logs[k].run) delete d.logs[k]
  }), [update])

  // Ctrl/⌘+K abre e fecha a paleta (não com o corpo 3D aberto: ele tem o próprio Esc)
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        if (body) return
        e.preventDefault()
        setCmd((c) => !c)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [body])

  // troca de tela: a nova "bate" em 4 quadros (steps), sem deslizar
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return undefined }
    if (reduce || !main.current) return undefined
    const tw = gsap.fromTo(main.current, { opacity: 0 }, { opacity: 1, duration: 0.24, ease: 'steps(4)', clearProps: 'opacity' })
    return () => tw.progress(1).kill()
  }, [screen, reduce])

  const plan = planFor(data, t)
  const logged = !!data.logs[ymd(t)]?.gym
  const commands = (() => {
    const list = SCREENS.map(([k, , label]) => ({
      id: 'go-' + k, group: 'Ir para', label, hint: k === screen ? 'aqui' : null,
      // depois de fechar a paleta (que devolve o foco a quem a abriu), o foco vai para a tela nova
      run: () => { go(k); requestAnimationFrame(() => main.current?.focus({ preventScroll: true })) },
    }))
    if (hasGym(plan.gym)) {
      list.push({ id: 'gym', group: 'Ações', label: logged ? 'Desfazer o treino de hoje' : 'Marcar treino de hoje como feito', hint: plan.gym.title, run: toggleGym })
    }
    list.push(
      { id: 'body', group: 'Ações', label: 'Abrir o corpo em 3D', hint: 'tela cheia', run: () => setBody(true) },
      { id: 'theme', group: 'Ações', label: theme === 'dark' ? 'Tema claro (papel)' : 'Tema escuro (tinta)', run: toggleTheme },
      { id: 'gallery', group: 'Sair', label: 'Galeria de templates', run: () => goRoute({}) },
      { id: 'exit', group: 'Sair', label: 'Sair do template', hint: 'volta para o app', run: exitToApp },
    )
    return list
  })()

  const status = useMemo(() => (body ? muscleStatus(data) : null), [body, data])
  const exercises = useMemo(() => (body ? exercisesByMuscle(data, today()) : null), [body, data])
  const trigger = mac ? '⌘K' : 'Ctrl K'

  return (
    <div className="t04">
      <a className="t4-skip" href="#t4-main" onClick={skipTo('t4-main')}>Pular para o conteúdo</a>

      <header className="t4-corner t4-tl">
        <button type="button" className="t4-word" onClick={() => go('home')} aria-label="Stoned Gym, início">Stoned<br />Gym</button>
        <p className="t4-date">{DAYS_SHORT[dow(t)]} {t.getDate()} {MONTHS[t.getMonth()].slice(0, 3)} · S{weekOfMonth(t)}</p>
      </header>

      <div className="t4-corner t4-tr">
        <button type="button" className="t4-trigger" onClick={() => setCmd(true)} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">
          <kbd>{trigger}</kbd> Comandos
        </button>
      </div>

      <nav className="t4-corner t4-bl" aria-label="Principal">
        <ul>
          {SCREENS.map(([k, , label], i) => (
            <li key={k}>
              <button type="button" aria-current={screen === k ? 'page' : undefined} onClick={() => go(k)}>
                <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span> {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="t4-corner t4-br">
        <p className="t4-me">{name}<span className="t4-me-tag">Prévia</span></p>
        <p className="t4-me-sub">{demo ? 'Conta de demonstração' : '@' + user} · prévia, nada é salvo</p>
      </div>

      <main id="t4-main" ref={main} tabIndex={-1} className="t4-main">
        {screen === 'home' ? <Home04 liquid={!body} reduce={reduce} openBody={() => setBody(true)} toggleGym={toggleGym} />
          : screen === 'profile' ? <Profile04 />
          : <div className="t4-legacy"><Legacy screen={screen} go={go} /></div>}
      </main>

      <button type="button" className="t4-mcmd" onClick={() => setCmd(true)} aria-haspopup="dialog">Comandos</button>

      {cmd && <Command04 commands={commands} onClose={() => setCmd(false)} reduce={reduce} />}
      {body && (
        <Body04
          onClose={() => setBody(false)} status={status} exercises={exercises} sex={data.profile.sex} reduce={reduce}
          onPlan={() => { setBody(false); go('gym') }}
        />
      )}
    </div>
  )
}
