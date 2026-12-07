import gsap from 'gsap'

/** Partículas que explodem a partir do elemento (ao concluir treino/corrida). */
export function burst(el, color) {
  if (!el) return
  const r = el.getBoundingClientRect()
  for (let i = 0; i < 18; i++) {
    const p = document.createElement('i')
    p.className = 'spark'
    p.style.background = color
    p.style.left = r.left + r.width / 2 + 'px'
    p.style.top = r.top + r.height / 2 + 'px'
    document.body.appendChild(p)
    const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 70
    gsap.to(p, { x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: 0.3, duration: 0.8 + Math.random() * 0.4, ease: 'expo.out', onComplete: () => p.remove() })
  }
}

