import { useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useStore } from '../store'
import { Icon, ThemeToggle } from '../components/ui'
import { LETTERS } from '../components/Loader'
import { GLASS_ICONS, GlassDefs, GlassIcon } from '../components/GlassIcons'

const STONED = LETTERS.filter(([gym]) => !gym)
const GYM = LETTERS.filter(([gym]) => gym)

// Uma linha do letreiro (mesmas letras da tela de carregamento). A camada "fantasma" com blur horizontal
// dá o rastro de velocidade das bordas; as cores vêm dos tokens --wm-* para funcionar nos dois temas.
function WordLine({ id, letters, viewBox, colors }) {
  return (
    <svg className={'wm-line wm-' + id} viewBox={viewBox} aria-hidden="true">
      <defs>
        <linearGradient id={'sga-' + id} gradientUnits="userSpaceOnUse" x1="0" y1="-84" x2="0" y2="0">
          {colors.map((v, i) => <stop key={v} offset={i / (colors.length - 1)} style={{ stopColor: `var(${v})` }} />)}
        </linearGradient>
        <filter id={'sga-blur-' + id} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5 0.6" /></filter>
      </defs>
      <use className="wm-ghost" href={'#sga-g-' + id} filter={`url(#sga-blur-${id})`} />
      <g id={'sga-g-' + id} fill={`url(#sga-${id})`}>
        {letters.map(([, d], i) => <path key={i} className="wm-ch" d={d} />)}
      </g>
    </svg>
  )
}

function GlassStrip() {
  return (
    <div className="glass-strip">
      <GlassDefs />
      <span className="glass-fx" aria-hidden="true"><span className="glass-sheen" /></span>
      {/* o rótulo só aparece no hover, mas fica legível para leitores de tela (opacity, não display:none) */}
      <ul aria-label="Do cultivo ao treino">
        {GLASS_ICONS.map((g) => (
          <li key={g.key} className="gi-item">
            <span className="gi-wrap"><GlassIcon parts={g.parts} /></span>
            <span className="gi-label">{g.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Auth() {
  const { login, register } = useStore()
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ user: '', pass: '', pass2: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const root = useRef(null)
  const prevMode = useRef(mode)

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      // entrada e movimento ambiente só para quem não pediu menos animação (com "reduce" a tela já nasce pronta)
      gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
        tl.from('.wm-ch', { y: 110, duration: 1.1, stagger: 0.04 })
          .from('.wm-ghost', { opacity: 0, duration: 1 }, '-=0.5')
          .from('.glass-strip', { opacity: 0, y: 24, scale: 0.96, duration: 1 }, '-=1')
          .from('.gi-item', { opacity: 0, y: 14, scale: 0.6, duration: 0.8, stagger: 0.06, ease: 'back.out(2)' }, '-=0.75')
          .from('.auth-sub, .auth-feat', { opacity: 0, x: -14, duration: 0.7, stagger: 0.07 }, '-=0.6')
          .from('.auth-tabs, .auth-form > *', { opacity: 0, x: 24, duration: 0.8, stagger: 0.06 }, 0.2)

        gsap.to('.blob.a', { x: 70, y: -40, duration: 10, yoyo: true, repeat: -1, ease: 'sine.inOut' })
        gsap.to('.blob.b', { x: -60, y: 30, duration: 12, yoyo: true, repeat: -1, ease: 'sine.inOut' })
        // a luz atravessa o vidro e acende os ícones na ordem da história (planta → treino → descanso)
        const wave = gsap.timeline({ repeat: -1, repeatDelay: 4.5, delay: 2.6 })
        wave.fromTo('.glass-sheen', { xPercent: -120 }, { xPercent: 650, duration: 1.8, ease: 'power2.inOut' })
          .to('.gi', { y: -4, duration: 0.3, stagger: 0.16, ease: 'power2.out', yoyo: true, repeat: 1 }, 0.1)
      })
    }, root)
    return () => ctx.revert()
  }, [])

  // ao trocar de aba, o campo de confirmação entra/sai e o título ativo pulsa
  // compara com a aba anterior (e não com "primeira execução"): no StrictMode o efeito roda duas vezes na montagem
  useLayoutEffect(() => {
    if (prevMode.current === mode) return
    prevMode.current = mode
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      gsap.fromTo('.auth-tab.on', { y: 6, opacity: 0.4 }, { y: 0, opacity: 1, duration: 0.5, ease: 'expo.out' })
      if (mode === 'register') gsap.from('.auth-extra', { opacity: 0, y: -10, duration: 0.5, ease: 'expo.out' })
    }, root)
    return () => ctx.revert()
  }, [mode])

  const pick = (m) => { setMode(m); setErr('') }

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (mode === 'register' && f.pass !== f.pass2) return setErr('As senhas não conferem.')
    setBusy(true)
    try {
      if (mode === 'login') await login(f.user, f.pass)
      else await register(f.user, f.pass)
    } catch (ex) {
      setErr(ex.message)
      gsap.fromTo('.auth-form', { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' })
    }
    setBusy(false)
  }

  return (
    <div className="auth" ref={root}>
      <section className="auth-hero">
        <div className="blob a" />
        <div className="blob b" />
        <h1 className="auth-wm" aria-label="Stoned Gym">
          <WordLine id="stoned" letters={STONED} viewBox="-6 -92 601 100" colors={['--wm-s1', '--wm-s2', '--wm-s3']} />
          <WordLine id="gym" letters={GYM} viewBox="614 -92 353 100" colors={['--wm-g1', '--wm-g2', '--wm-g3']} />
        </h1>
        <GlassStrip />
        <p className="auth-sub">Seu treino, sua corrida e seu corpo — em raio-x.</p>
        <ul className="auth-feats">
          <li className="auth-feat"><Icon name="dumbbell" size={15} /> Rotinas por dia e blocos de Força, Hipertrofia, Resistência…</li>
          <li className="auth-feat"><Icon name="run" size={15} /> Planos de corrida com percurso que cresce a cada km</li>
          <li className="auth-feat"><Icon name="target" size={15} /> Corpo 3D que mostra quais músculos precisam descansar</li>
          <li className="auth-feat"><Icon name="flame" size={15} /> Calorias, VO₂máx, zonas de FC e previsões de prova</li>
        </ul>
      </section>

      <section className="auth-panel">
        <ThemeToggle className="auth-theme" />
        <div className="auth-tabs">
          <button type="button" className={'auth-tab' + (mode === 'login' ? ' on' : '')} aria-pressed={mode === 'login'} onClick={() => pick('login')}>Entrar</button>
          <span className="auth-slash" aria-hidden="true">/</span>
          <button type="button" className={'auth-tab' + (mode === 'register' ? ' on' : '')} aria-pressed={mode === 'register'} onClick={() => pick('register')}>Criar Conta</button>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <label className="auth-field"><span>Usuário</span><input autoComplete="username" value={f.user} onChange={(e) => setF({ ...f, user: e.target.value })} required /></label>
          <label className="auth-field"><span>Senha</span><input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} required /></label>
          {mode === 'register' && <label className="auth-field auth-extra"><span>Confirmar Senha</span><input type="password" autoComplete="new-password" value={f.pass2} onChange={(e) => setF({ ...f, pass2: e.target.value })} required /></label>}
          {err && <p className="err" role="alert">{err}</p>}
          <button className="auth-submit" disabled={busy}>{busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar Conta e Começar'}</button>
        </form>
      </section>
    </div>
  )
}
