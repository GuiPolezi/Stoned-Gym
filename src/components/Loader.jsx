import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useStore } from '../store'
import Backdrop from './Backdrop'

// Tela de carregamento: o personagem acende o joint e a fumaça "escreve" o letreiro.
// Fica por cima do app até a animação terminar E o store sair do boot; depois some e chama onDone.
// A cena 3D (Three.js) vem por import() para não pesar o chunk principal.
export default function Loader({ onDone }) {
  const { booting } = useStore()
  const root = useRef(null)
  const canvas = useRef(null)
  const wordmark = useRef(null)
  const shine = useRef(null)
  const done = useRef(onDone)
  const [introDone, setIntroDone] = useState(false)
  useEffect(() => { done.current = onDone })

  useEffect(() => {
    let alive = true, api = null, fallback = null
    const finishIntro = () => { if (alive) setIntroDone(true) }
    import('./loader/scene.js')
      // a cena resolve só depois de compilar shaders e desenhar o 1º quadro: o play() começa sem engasgo
      .then(({ createLoaderScene }) => alive ? createLoaderScene({ root: root.current, canvas: canvas.current, wordmark: wordmark.current, shine: shine.current, onComplete: finishIntro }) : null)
      .then((scene) => {
        if (!scene) return
        if (!alive) { scene.dispose(); return }   // desmontou durante o preparo
        api = scene
        if (import.meta.env.DEV) window.__sgLoader = scene   // DEV: medir travadas com scene.tl.time()
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { api.tl.progress(1); finishIntro() }
        else api.tl.play(0)
      })
      .catch(() => {
        // sem WebGL (ou falha ao carregar a cena): mostra só o letreiro e segue
        if (!alive) return
        const w = wordmark.current
        w.style.webkitMaskImage = 'none'; w.style.maskImage = 'none'
        fallback = gsap.timeline({ onComplete: finishIntro }).from(w, { opacity: 0, duration: 0.6 }).to({}, { duration: 0.6 })
      })
    return () => { alive = false; api?.dispose(); fallback?.kill() }
  }, [])

  useEffect(() => {
    if (!introDone || booting) return
    document.documentElement.classList.remove('sg-boot')
    window.dispatchEvent(new CustomEvent('stonedgym:intro-done'))
    const tw = gsap.to(root.current, { autoAlpha: 0, duration: 0.6, ease: 'power2.out', onComplete: () => done.current?.() })
    return () => tw.kill()
  }, [introDone, booting])

  return (
    <div className="loader" ref={root} role="status" aria-live="polite" aria-busy={!(introDone && !booting)} aria-label="Carregando Stoned Gym">
      <Backdrop />
      <div className="loader-title">
        <svg className="loader-wordmark" ref={wordmark} viewBox="-6 -92 973 100" role="img" aria-label="Stoned Gym">
          <defs>
            <linearGradient id="sgl-stoned" gradientUnits="userSpaceOnUse" x1="0" y1="-84" x2="0" y2="0"><stop offset="0" stopColor="#4a5868" /><stop offset=".55" stopColor="#18202a" /><stop offset="1" stopColor="#07090c" /></linearGradient>
            <linearGradient id="sgl-gym" gradientUnits="userSpaceOnUse" x1="0" y1="-84" x2="0" y2="0"><stop offset="0" stopColor="#a6e23c" /><stop offset=".55" stopColor="#5a9a10" /><stop offset="1" stopColor="#2f5a04" /></linearGradient>
            <linearGradient id="sgl-shine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".6" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
            <clipPath id="sgl-clip">
              {LETTERS.map((_, i) => <use key={i} href={'#sgl-' + (i + 1)} />)}
            </clipPath>
          </defs>
          {LETTERS.map(([gym, d], i) => <path key={i} id={'sgl-' + (i + 1)} fill={gym ? 'url(#sgl-gym)' : 'url(#sgl-stoned)'} d={d} />)}
          <g clipPath="url(#sgl-clip)"><rect ref={shine} x="-140" y="-100" width="70" height="120" fill="url(#sgl-shine)" transform="skewX(-22)" /></g>
        </svg>
      </div>
      <canvas className="loader-stage" ref={canvas} />
    </div>
  )
}

// letras do letreiro: [é "GYM"?, path] — também usadas no login (pages/Auth.jsx)
export const LETTERS = [
  [false, 'M0 -27.6H26.4Q26.9 -24.6 29.3 -22.5Q31.7 -20.3 35.8 -19.1Q40 -17.9 45.6 -17.9Q53.3 -17.9 57.6 -19.7Q61.9 -21.5 61.9 -25.2Q61.9 -27.8 59.5 -29.4Q57 -31 49.7 -31.6L34.9 -32.8Q16.8 -34.2 8.7 -40.7Q0.6 -47.3 0.6 -58.4Q0.6 -67.4 5.8 -73.5Q11.1 -79.6 20.5 -82.8Q29.9 -85.9 42.7 -85.9Q55 -85.9 64.6 -82.4Q74.1 -79 79.8 -72.6Q85.5 -66.3 86 -57.9H59.6Q59.1 -60.4 57.1 -62.2Q55 -64.1 51.2 -65.1Q47.4 -66.1 42.1 -66.1Q35.2 -66.1 31.1 -64.4Q27 -62.7 27 -59.4Q27 -56.9 29.4 -55.3Q31.8 -53.8 38.3 -53.2L54.5 -51.9Q66.6 -51 74.1 -48.1Q81.5 -45.2 84.9 -40.4Q88.3 -35.5 88.3 -28.1Q88.3 -19.2 82.9 -12.4Q77.5 -5.6 67.8 -1.8Q58.1 1.9 45.1 1.9Q31.8 1.9 21.7 -1.8Q11.6 -5.5 5.9 -12.2Q0.2 -18.8 0 -27.6Z'],
  [false, 'M93.1 -84H181.4V-60.8H150.3V0H124.2V-60.8H93.1Z'],
  [false, 'M236.9 1.9Q221.8 1.9 210.4 -3.6Q199 -9.1 192.7 -18.9Q186.4 -28.8 186.4 -42Q186.4 -55.2 192.7 -65.1Q199 -74.9 210.4 -80.4Q221.8 -85.9 236.9 -85.9Q252 -85.9 263.4 -80.4Q274.7 -74.9 281.1 -65.1Q287.4 -55.2 287.4 -42Q287.4 -28.8 281.1 -18.9Q274.7 -9.1 263.4 -3.6Q252 1.9 236.9 1.9ZM236.9 -21.3Q244.4 -21.3 249.8 -23.8Q255.2 -26.3 258.2 -31Q261.1 -35.6 261.1 -42Q261.1 -48.4 258.2 -53Q255.2 -57.7 249.8 -60.2Q244.4 -62.7 236.9 -62.7Q229.4 -62.7 223.9 -60.2Q218.5 -57.7 215.6 -53Q212.7 -48.4 212.7 -42Q212.7 -35.6 215.6 -31Q218.5 -26.3 223.9 -23.8Q229.4 -21.3 236.9 -21.3Z'],
  [false, 'M367.7 -29.7V-84H393V0H360.3L322.6 -56V0H297.4V-84H331.1Z'],
  [false, 'M479.7 -51.2V-32.8H433.7L431.6 -20.8H483.6V0H404L410.3 -42L404 -84H483.1V-63.2H431.6L433.7 -51.2Z'],
  [false, 'M538.4 -84Q553.5 -84 564.9 -78.8Q576.2 -73.6 582.6 -64.2Q588.9 -54.8 588.9 -42Q588.9 -29.3 582.6 -19.9Q576.2 -10.4 564.9 -5.2Q553.5 0 538.4 0H495.2V-84ZM521 -23.2H540.4Q547.2 -23.2 552.2 -25.5Q557.2 -27.8 559.9 -32Q562.6 -36.3 562.6 -42Q562.6 -47.8 559.9 -52Q557.2 -56.2 552.2 -58.5Q547.2 -60.8 540.4 -60.8H521Z'],
  [true, 'M673.7 -26.1V-44.2H718.9V0H700.6L699.4 -10.1Q699.3 -9.9 699.1 -9.7Q693.9 -4.3 686.1 -1.2Q678.2 1.9 667.7 1.9Q657.9 1.9 649.2 -1Q640.6 -3.8 634 -9.4Q627.4 -14.9 623.6 -23.1Q619.9 -31.2 619.9 -42Q619.9 -52.8 623.6 -60.9Q627.4 -69.1 634.2 -74.6Q641 -80.2 649.9 -83Q658.8 -85.9 669.1 -85.9Q683.3 -85.9 693.5 -81.6Q703.8 -77.4 710.1 -69.9Q716.3 -62.4 718.1 -52.6H691.9Q690.9 -56.3 687.7 -59Q684.5 -61.6 679.8 -63Q675.1 -64.4 669.3 -64.4Q662.1 -64.4 656.9 -61.9Q651.7 -59.5 648.9 -54.5Q646.1 -49.6 646.1 -42Q646.1 -34.4 649.2 -29.2Q652.3 -24.1 658 -21.5Q663.8 -18.9 671.6 -18.9Q679.3 -18.9 685.2 -20.9Q690.5 -22.7 693.8 -26.1Z'],
  [true, 'M763.1 0V-33.7L723.8 -84H752.5L776.1 -53.8L799.7 -84H828.3L789.2 -34.2V0Z'],
  [true, 'M961 -84V0H936.2V-61.3L911 0H885L859.7 -61.2V0H834.9V-84H875.1L898 -25.9L920.7 -84Z'],
]
