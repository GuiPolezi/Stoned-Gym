import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { createRoot } from 'react-dom/client'
import gsap from 'gsap'
import { toggleTheme, useTheme } from '../lib/theme'

const P = {
  home: 'M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  dumbbell: 'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11',
  run: 'M13 4.5a1.5 1.5 0 1 0 0-.01M8 21l3-6 3 2v4M6 12l3-3 4 1 3 3h3M11 15l-1-4',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5 10 17 19 7',
  x: 'M6 6l12 12M18 6 6 18',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  play: 'M8 5v14l11-7z',
  chev: 'M9 6l6 6-6 6',
  chevL: 'M15 6l-6 6 6 6',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  flame: 'M12 21c-4 0-6.5-2.8-6.5-6.3 0-3.8 3-5.7 4-9.7 2.2 1.5 3.3 3.3 3.5 5.3 1-.7 1.7-1.8 2-3 1.9 1.8 3.5 4.3 3.5 7.4 0 3.5-2.5 6.3-6.5 6.3z',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6z',
  copy: 'M8 8h11v11H8zM5 16V5h11',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  cloud: 'M7 18a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 9a4.5 4.5 0 0 1 .5 9z',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  upload: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  apple: 'M12 7.5c-1.6-1.3-3.7-1.6-5.2-.6C4.6 8.5 4.6 12.4 6 15.6c1.2 2.8 3 4.9 4.4 4.9.8 0 1-.4 1.6-.4s.8.4 1.6.4c1.4 0 3.2-2.1 4.4-4.9 1.4-3.2 1.4-7.1-.8-8.7-1.5-1-3.6-.7-5.2.6zM12 7.5c0-2 1-3.6 3-4.5',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  more: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
}
export function Icon({ name, size = 18, stroke = 1.8, ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" {...rest}>
      <path d={P[name]} />
    </svg>
  )
}

/** Alterna tema claro/escuro. `label` mostra o texto ao lado do ícone. */
export function ThemeToggle({ label = false, className = '' }) {
  const theme = useTheme()
  const icon = useRef(null)
  const next = theme === 'dark' ? 'claro' : 'escuro'
  const click = () => {
    toggleTheme()
    gsap.fromTo(icon.current, { rotate: -120, scale: 0.4, opacity: 0 }, { rotate: 0, scale: 1, opacity: 1, duration: 0.6, ease: 'back.out(2)' })
  }
  return (
    <button type="button" className={(label ? 'btn ghost sm theme-btn ' : 'icon-btn theme-btn ') + className} onClick={click} aria-label={'Mudar para tema ' + next} title={'Tema ' + next}>
      <span ref={icon} className="theme-ic"><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} /></span>
      {label && <span>Tema {next}</span>}
    </button>
  )
}

export function Modal({ open, onClose, title, children, wide }) {
  const box = useRef(null)
  const bg = useRef(null)
  useLayoutEffect(() => {
    if (!open) return
    gsap.fromTo(bg.current, { opacity: 0 }, { opacity: 1, duration: 0.25 })
    gsap.fromTo(box.current, { y: 30, scale: 0.96, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.45, ease: 'expo.out' })
  }, [open])
  useEffect(() => {
    if (!open) return
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="modal-bg" ref={bg} onMouseDown={(e) => e.target === bg.current && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} ref={box}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar"><Icon name="x" /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export function Counter({ value, decimals = 0, suffix = '' }) {
  const ref = useRef(null)
  const prev = useRef(0)
  useEffect(() => {
    const o = { v: prev.current }
    const target = isFinite(value) && value != null ? value : 0
    const tw = gsap.to(o, {
      v: target, duration: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 1.2, ease: 'power3.out',
      onUpdate: () => {
        // sem valor: só o traço (sem "—%" / "— kcal")
        if (ref.current) ref.current.textContent = value == null || !isFinite(value) ? '—' : o.v.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix
      },
    })
    prev.current = target
    return () => tw.kill()
  }, [value, decimals, suffix])
  return <span ref={ref}>0</span>
}

/** Anima a entrada dos elementos .reveal dentro do container. */
export function useReveal(deps = []) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    if (!ref.current) return
    const ctx = gsap.context(() => {
      gsap.from('.reveal', { y: 28, opacity: 0, duration: 0.8, ease: 'expo.out', stagger: 0.06, clearProps: 'all' })
    }, ref)
    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return ref
}

/** Título de seção com o texto dentro de uma máscara (sobe de baixo ao entrar na tela). Usado na Início e no Perfil. */
export function Title({ as: Tag = 'h2', className = '', children }) {
  return <Tag className={'h-title ' + className}><span className="h-mask"><span className="h-rise">{children}</span></span></Tag>
}

/** Cartão de número da Início/Perfil: rótulo, valor animado (Counter) na cor `color` e dica. */
export function Kpi({ label, value, decimals = 0, suffix = '', hint, color, className = 'h-anim' }) {
  return (
    <div className={'kpi ' + className} style={{ '--k': color }}>
      <span className="kpi-label">{label}</span>
      <b className="kpi-value"><Counter value={value} decimals={decimals} suffix={suffix} /></b>
      <span className="kpi-hint">{hint}</span>
    </div>
  )
}

export function Stat({ label, value, decimals = 0, suffix = '', hint, accent }) {
  return (
    <div className="stat" style={accent ? { '--acc': accent } : undefined}>
      <span className="stat-label">{label}</span>
      <span className="stat-value"><Counter value={value} decimals={decimals} suffix={suffix} /></span>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  )
}

export function Bars({ items, max, unit = '', color = 'var(--lime)', horizontal = true }) {
  const ref = useRef(null)
  const m = max || Math.max(1, ...items.map((i) => i.value))
  useLayoutEffect(() => {
    if (!ref.current) return
    const ctx = gsap.context(() => {
      gsap.from('.bar-fill', { scaleX: horizontal ? 0 : 1, scaleY: horizontal ? 1 : 0, duration: 1, ease: 'expo.out', stagger: 0.04 })
    }, ref)
    return () => ctx.revert()
  }, [items, horizontal])
  if (horizontal)
    return (
      <div className="hbars" ref={ref}>
        {items.map((it) => (
          <div className="hbar" key={it.label}>
            <span className="hbar-label">{it.label}</span>
            <div className="hbar-track">
              {it.ref && <i className="hbar-ref" style={{ left: `${Math.min(100, (it.ref[0] / m) * 100)}%`, width: `${Math.min(100, ((it.ref[1] - it.ref[0]) / m) * 100)}%` }} />}
              <div className="bar-fill" style={{ width: `${(it.value / m) * 100}%`, background: it.color || color }} />
            </div>
            <span className="hbar-val">{it.value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}{unit}</span>
          </div>
        ))}
      </div>
    )
  return (
    <div className="vbars" ref={ref}>
      {items.map((it) => (
        <div className="vbar" key={it.label}>
          <span className="vbar-val">{it.value ? it.value.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + unit : ''}</span>
          <div className="vbar-track"><div className="bar-fill" style={{ height: `${(it.value / m) * 100}%`, background: it.color || color }} /></div>
          <span className="vbar-label">{it.label}</span>
        </div>
      ))}
    </div>
  )
}

export function Field({ label, hint, children, span }) {
  return (
    <label className="field" style={span ? { gridColumn: `span ${span}` } : undefined}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  )
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" className={'toggle' + (checked ? ' on' : '')} onClick={() => onChange(!checked)}>
      <i />
      {label && <span>{label}</span>}
    </button>
  )
}

/** Substitutos de confirm()/alert() — o sandbox do artifact bloqueia os nativos. */
export function ask(message, { ok = 'Confirmar', cancel = 'Cancelar', title = 'Confirmar', danger = false } = {}) {
  return new Promise((res) => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    const done = (v) => { root.unmount(); host.remove(); res(v) }
    root.render(
      <Modal open onClose={() => done(false)} title={title}>
        <p className="ask-msg" style={{ margin: 0, lineHeight: 1.5 }}>{message}</p>
        <div className="form-actions" style={{ marginTop: 18 }}>
          {cancel && <button className="btn ghost" onClick={() => done(false)}>{cancel}</button>}
          <button className={danger ? 'btn danger-fill' : 'btn primary'} onClick={() => done(true)}>{ok}</button>
        </div>
      </Modal>,
    )
  })
}
export const notify = (message, title = 'Aviso') => ask(message, { ok: 'Ok', cancel: null, title })
export const inArtifact = () => typeof window !== 'undefined' && !!window.claude && typeof window.claude.use === 'function'
