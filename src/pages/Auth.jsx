import { useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useStore } from '../store'
import { Icon, ThemeToggle } from '../components/ui'

export default function Auth() {
  const { login, register } = useStore()
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ user: '', pass: '', pass2: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const root = useRef(null)

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
      tl.from('.auth-title .ch', { yPercent: 120, rotate: 8, opacity: 0, duration: 1.1, stagger: 0.035 })
        .from('.auth-sub', { opacity: 0, y: 12, duration: 0.8 }, '-=0.7')
        .from('.auth-card', { opacity: 0, y: 40, duration: 1 }, '-=0.7')
        .from('.auth-feat', { opacity: 0, x: -16, stagger: 0.08, duration: 0.7 }, '-=0.6')
      gsap.to('.orb.a', { x: 60, y: -40, duration: 9, yoyo: true, repeat: -1, ease: 'sine.inOut' })
      gsap.to('.orb.b', { x: -50, y: 50, duration: 11, yoyo: true, repeat: -1, ease: 'sine.inOut' })
      gsap.to('.ring', { rotate: 360, duration: 60, repeat: -1, ease: 'none' })
    }, root)
    return () => ctx.revert()
  }, [])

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
      gsap.fromTo('.auth-card', { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' })
    }
    setBusy(false)
  }

  const title = 'STONED GYM'
  return (
    <div className="auth" ref={root}>
      <ThemeToggle className="auth-theme" />
      <div className="orb a" />
      <div className="orb b" />
      <svg className="ring" viewBox="0 0 400 400"><circle cx="200" cy="200" r="190" /><circle cx="200" cy="200" r="150" /></svg>
      <div className="auth-left">
        <h1 className="auth-title" aria-label={title}>
          {title.split('').map((c, i) => <span key={i} className="ch-wrap"><span className="ch">{c === ' ' ? ' ' : c}</span></span>)}
        </h1>
        <p className="auth-sub">Seu treino, sua corrida e seu corpo — em raio-x.</p>
        <ul className="auth-feats">
          <li className="auth-feat"><Icon name="dumbbell" /> Rotinas por dia e blocos de Força, Hipertrofia, Resistência…</li>
          <li className="auth-feat"><Icon name="run" /> Planos de corrida com percurso que cresce a cada km</li>
          <li className="auth-feat"><Icon name="target" /> Corpo 3D que mostra quais músculos precisam descansar</li>
          <li className="auth-feat"><Icon name="flame" /> Calorias, VO₂máx, zonas de FC e previsões de prova</li>
        </ul>
      </div>
      <form className="auth-card" onSubmit={submit}>
        <div className="seg full">
          <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setErr('') }}>Entrar</button>
          <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => { setMode('register'); setErr('') }}>Criar conta</button>
        </div>
        <label className="field"><span className="field-label">Usuário</span><input autoComplete="username" value={f.user} onChange={(e) => setF({ ...f, user: e.target.value })} required /></label>
        <label className="field"><span className="field-label">Senha</span><input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} required /></label>
        {mode === 'register' && <label className="field"><span className="field-label">Confirmar senha</span><input type="password" autoComplete="new-password" value={f.pass2} onChange={(e) => setF({ ...f, pass2: e.target.value })} required /></label>}
        {err && <p className="err">{err}</p>}
        <button className="btn primary big" disabled={busy}>{busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta e começar'}</button>
        <p className="muted tiny">Senhas são guardadas com hash PBKDF2. Cada usuário tem seus próprios treinos.</p>
      </form>
    </div>
  )
}
