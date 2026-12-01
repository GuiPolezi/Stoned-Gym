import * as THREE from 'three'
import gsap from 'gsap'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { MUSCLES } from '../../lib/muscles'
import { heatColor } from './heat'

/* Modo Anatômico: iluminação, estados no MeshPhysicalMaterial e a varredura da troca de modo. */

const RED = new THREE.Color('#ff2d4b')
const AMBER = new THREE.Color('#ffae3d')
const BLACK = new THREE.Color(0, 0, 0)
const tmp = new THREE.Color()

/** Environment (RoomEnvironment via PMREM) + key light quente + rim light fria. */
export function setupLighting(scene, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const envTarget = pmrem.fromScene(room, 0.04) // o render target é nosso: liberar ele, não só a textura
  const env = envTarget.texture
  room.dispose()
  pmrem.dispose()
  const key = new THREE.DirectionalLight('#fff1e0', 1.5)
  key.position.set(1.6, 2.6, 3.2)
  const rim = new THREE.DirectionalLight('#9fd8ff', 1.4)
  rim.position.set(-2.2, 1.8, -3)
  const lights = new THREE.Group()
  lights.add(key, rim)
  scene.add(lights)
  return {
    /** Liga/desliga a luz do modo Anatômico (o raio-x não usa luz). */
    set(on) {
      scene.environment = on ? env : null
      scene.environmentIntensity = 0.3
      lights.visible = on
    },
    dispose() {
      scene.environment = null
      envTarget.dispose()
      scene.remove(lights)
    },
  }
}

/**
 * Grava o estado de cada grupo nos materiais realistas; a cor é aplicada em paintFlesh.
 * paint = 'volume' troca o estado pelo mapa de calor das séries da semana.
 */
export function applyFleshStatus(fleshGroups, status, duration = 0.9, paint = 'state') {
  const vol = paint === 'volume'
  const heat = new THREE.Color()
  for (const key of Object.keys(MUSCLES)) {
    const st = status[key]
    const level = st?.level || 'fresh'
    const sets = st?.weekSets || 0
    heatColor(sets, heat)
    for (const mat of fleshGroups[key] || []) {
      const u = mat.userData
      u.amount = st?.amount || 0
      // GSAP só nos números de userData (sem recriar material); paintFlesh aplica a cada quadro
      gsap.to(u, {
        week: !vol && level === 'week' ? 1 : 0,
        hot: !vol && level === 'recovering' ? 1 : 0,
        heatMix: vol ? (sets ? 1 : 0.4) : 0, // sem séries: só um leve tom frio sobre a carne
        duration, overwrite: 'auto',
      })
      gsap.to(u.heat, { r: heat.r, g: heat.g, b: heat.b, duration, overwrite: 'auto' })
    }
  }
}

/**
 * Cor de cada músculo a partir do estado: pronto = carne natural; semana = leve tom âmbar;
 * recuperando = emissivo vermelho pulsando por cima; volume = carne tingida pelo mapa de calor.
 * Hover/seleção clareia a cor.
 */
export function paintFlesh(mats, t) {
  const pulse = 1 + 0.45 * Math.sin(t * 3.2)
  for (const m of mats) {
    const u = m.userData
    tmp.copy(u.base).lerp(AMBER, 0.28 * u.week)
    if (u.heatMix > 0.001) tmp.lerp(u.heat, 0.85 * Math.min(1, u.heatMix))
    m.color.copy(tmp).multiplyScalar(1 + 0.35 * u.hover)
    if (u.hot > 0.001) {
      m.emissive.copy(RED)
      m.emissiveIntensity = u.hot * (0.35 + u.amount * 0.5) * pulse
    } else if (u.heatMix > 0.001) {
      m.emissive.copy(u.heat)
      m.emissiveIntensity = 0.12 * u.heatMix
    } else if (u.week > 0.001) {
      m.emissive.copy(AMBER)
      m.emissiveIntensity = 0.06 * u.week
    } else {
      m.emissive.copy(BLACK)
      m.emissiveIntensity = 0
    }
  }
}

// bloom por modo: no raio-x tudo brilha; no anatômico só passam os emissivos fortes (recuperando)
const BLOOM = {
  xray: { strength: 0.55, threshold: 0.12 },
  anatomy: { strength: 0.6, threshold: 0.8 },
}

/**
 * Troca Raio-X ↔ Anatômico com uma linha de varredura que desce pelo corpo: acima dela o modo
 * novo, abaixo o antigo. O material realista corta com um plano de clipping; o raio-x com uClip.
 */
export function createModeSwitch({ renderer, scene, bloom, lighting, anatomy, span, onChange }) {
  const { xrayRoot, fleshRoot, mats: xrayMats, fleshMats, fleshExtra = [] } = anatomy
  renderer.localClippingEnabled = true
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 10) // y > -10: não corta nada
  for (const m of [...fleshMats, ...fleshExtra]) m.clippingPlanes = [plane] // fleshExtra = olhos

  const ringMat = new THREE.MeshBasicMaterial({ color: '#6ee7ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.36, 96), ringMat)
  const discMat = ringMat.clone()
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.34, 64), discMat)
  const sweep = new THREE.Group()
  sweep.add(ring, disc)
  sweep.rotation.x = -Math.PI / 2
  sweep.visible = false
  scene.add(sweep)

  let mode = 'xray'
  let orient = null // modo desenhado ACIMA da linha durante a varredura (null = parado)
  let toned = 'xray' // modo cujo tone mapping/bloom está aplicado
  const s = { cut: 0, glow: 0 }
  const top = span + 0.06, bottom = -0.04
  const look = (to) => {
    if (to === toned) return
    toned = to
    renderer.toneMapping = to === 'anatomy' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping
    gsap.to(bloom, { ...BLOOM[to], duration: 0.8 })
  }
  const setCut = () => {
    plane.normal.set(0, orient === 'anatomy' ? 1 : -1, 0)
    plane.constant = orient === 'anatomy' ? -s.cut : s.cut
    for (const m of xrayMats) m.uniforms.uClip.value.set(s.cut, orient === 'anatomy' ? -1 : 1)
    sweep.position.y = s.cut
    ringMat.opacity = 0.9 * s.glow
    discMat.opacity = 0.12 * s.glow
    // tone mapping/bloom seguem o modo que ocupa a maior parte do corpo
    look(s.cut < span / 2 ? orient : orient === 'anatomy' ? 'xray' : 'anatomy')
  }
  const settle = (to) => {
    orient = null
    look(to)
    xrayRoot.visible = to === 'xray'
    fleshRoot.visible = to === 'anatomy'
    plane.normal.set(0, 1, 0)
    plane.constant = 10
    for (const m of xrayMats) m.uniforms.uClip.value.set(0, 0)
    sweep.visible = false
    if (to === 'xray') lighting.set(false)
  }

  return {
    get mode() { return mode },
    /**
     * Troca de modo; animate=false aplica na hora. Se uma varredura está em andamento, ela não
     * recomeça do topo: a linha só inverte o sentido a partir de onde está (sem salto de modo).
     */
    set(to, animate = true) {
      if (to === mode) return
      mode = to
      onChange?.(to)
      gsap.killTweensOf(s)
      lighting.set(true) // o anatômico aparece já na varredura
      xrayRoot.visible = true
      fleshRoot.visible = true
      if (!animate) { settle(to); return }
      if (orient === null) { orient = to; s.cut = top; s.glow = 0 }
      sweep.visible = true
      setCut()
      // acima da linha está "orient": descer revela orient; subir devolve o outro modo
      const target = to === orient ? bottom : top
      const duration = Math.max(0.3, (1.3 * Math.abs(target - s.cut)) / (top - bottom))
      gsap.to(s, { glow: 1, duration: 0.25 })
      gsap.to(s, { cut: target, duration, ease: 'power2.inOut', onUpdate: setCut, onComplete: () => settle(to) })
    },
    dispose() {
      gsap.killTweensOf([s, bloom])
      scene.remove(sweep)
      ring.geometry.dispose()
      disc.geometry.dispose()
      ringMat.dispose()
      discMat.dispose()
    },
  }
}
