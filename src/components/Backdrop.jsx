import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'

/**
 * Fundo do app: base em gradiente, três manchas de luz (cores da marca) que derivam devagar
 * e um grão fino por cima (textura de "pedra"). Fica atrás de todo o conteúdo e não recebe eventos.
 * Só transform é animado (barato: vai para a GPU sem repintar a tela); sem animação com movimento reduzido.
 */
export default function Backdrop() {
  const root = useRef(null)

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
        const drift = [
          { x: '12vw', y: '8vh', scale: 1.12, duration: 26 },
          { x: '-10vw', y: '-12vh', scale: 0.9, duration: 31 },
          { x: '8vw', y: '-6vh', scale: 1.08, duration: 23 },
        ]
        gsap.utils.toArray('.bd-blob').forEach((el, i) => {
          gsap.to(el, { ...drift[i % drift.length], ease: 'sine.inOut', yoyo: true, repeat: -1 })
        })
      })
    }, root)
    return () => ctx.revert()
  }, [])

  return (
    <div className="backdrop" ref={root} aria-hidden="true">
      <i className="bd-blob bd-a" />
      <i className="bd-blob bd-b" />
      <i className="bd-blob bd-c" />
    </div>
  )
}
