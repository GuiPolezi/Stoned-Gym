import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import gsap from 'gsap'
import { MUSCLES } from '../lib/muscles'

/* ---------- shader raio-x (fresnel + linha de varredura) ---------- */
const VERT = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  vec4 wp = modelMatrix * vec4(position,1.0);
  vW = wp.xyz;
  vN = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
const FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uPower; uniform float uBase; uniform float uIntensity;
uniform float uTime; uniform float uScanY; uniform float uPulse; uniform float uHover;
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPower);
  float scan = smoothstep(0.05, 0.0, abs(vW.y - uScanY)) * 0.55;
  float pulse = 1.0 + uPulse * 0.45 * sin(uTime * 3.2);
  float a = (f + uBase + scan) * uIntensity * pulse * (1.0 + uHover * 0.8);
  gl_FragColor = vec4(uColor * a, a);
}`

function xray(color, { power = 2.2, base = 0.03, intensity = 0.6, pulse = 0 } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uPower: { value: power },
      uBase: { value: base },
      uIntensity: { value: intensity },
      uTime: { value: 0 },
      uScanY: { value: 0 },
      uPulse: { value: pulse },
      uHover: { value: 0 },
    },
  })
}

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z)
const UP = V(0, 1, 0)

function limb(a, b, ra, rb, mat, seg = 24) {
  const dir = new THREE.Vector3().subVectors(b, a)
  const len = dir.length()
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rb, ra, len, seg, 1, true), mat)
  m.position.copy(a).addScaledVector(dir, 0.5)
  m.quaternion.setFromUnitVectors(UP, dir.clone().normalize())
  return m
}
function blob(pos, scale, mat, alignA, alignB) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), mat)
  m.position.copy(pos)
  m.scale.set(...scale)
  if (alignA && alignB) m.quaternion.setFromUnitVectors(UP, new THREE.Vector3().subVectors(alignB, alignA).normalize())
  return m
}
const lerp = (a, b, t) => a.clone().lerp(b, t)

function buildBody() {
  const root = new THREE.Group()
  const shellMat = xray('#7fdcff', { power: 2.4, base: 0.0, intensity: 0.42 })
  const jointMat = xray('#7fdcff', { power: 3.0, base: 0.0, intensity: 0.22 })
  const boneMat = xray('#eaf6ff', { power: 1.4, base: 0.1, intensity: 0.36 })

  /* --- pele / contorno --- */
  const prof = [[0.0, 0.8], [0.15, 0.815], [0.185, 0.9], [0.17, 0.99], [0.145, 1.07], [0.152, 1.15], [0.178, 1.26], [0.2, 1.36], [0.198, 1.425], [0.15, 1.475], [0.06, 1.5], [0.0, 1.505]]
  const curve = new THREE.SplineCurve(prof.map(([r, y]) => new THREE.Vector2(r, y)))
  const torso = new THREE.Mesh(new THREE.LatheGeometry(curve.getPoints(48), 56), shellMat)
  torso.scale.z = 0.62
  root.add(torso)
  root.add(limb(V(0, 1.47, -0.01), V(0, 1.58, 0), 0.058, 0.05, shellMat))
  const head = blob(V(0, 1.665, 0.005), [0.092, 0.118, 0.105], shellMat)
  root.add(head)

  const J = {}
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'R' : 'L'
    const S = V(s * 0.2, 1.405, 0), E = V(s * 0.33, 1.13, -0.015), W = V(s * 0.44, 0.885, 0.02)
    const Hd = V(s * 0.475, 0.8, 0.03)
    const H = V(s * 0.095, 0.865, 0), K = V(s * 0.115, 0.48, 0.012), A = V(s * 0.122, 0.09, -0.01)
    J[k] = { S, E, W, H, K, A }
    root.add(limb(S, E, 0.055, 0.042, shellMat), limb(E, W, 0.043, 0.028, shellMat))
    root.add(limb(H, K, 0.088, 0.054, shellMat), limb(K, A, 0.054, 0.034, shellMat))
    root.add(blob(S, [0.058, 0.058, 0.058], jointMat), blob(E, [0.043, 0.043, 0.043], jointMat), blob(K, [0.056, 0.056, 0.056], jointMat))
    root.add(blob(Hd, [0.032, 0.07, 0.018], shellMat, W, Hd))
    root.add(blob(V(s * 0.124, 0.03, 0.045), [0.045, 0.03, 0.115], shellMat))
  }

  /* --- esqueleto --- */
  const skel = new THREE.Group()
  skel.add(blob(V(0, 1.675, 0), [0.07, 0.085, 0.08], boneMat))
  skel.add(blob(V(0, 1.6, 0.03), [0.045, 0.03, 0.04], boneMat))
  for (let i = 0; i < 22; i++) {
    const y = 0.9 + i * 0.03
    const z = -0.045 + Math.sin((i / 22) * Math.PI) * 0.012
    skel.add(blob(V(0, y, z), [0.016, 0.011, 0.016], boneMat))
  }
  for (let i = 0; i < 9; i++) {
    const r = 0.1 + Math.sin(((i + 1) / 10) * Math.PI) * 0.045
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0055, 6, 40, Math.PI * 1.65), boneMat)
    rib.rotation.x = Math.PI / 2
    rib.rotation.z = Math.PI / 2 + Math.PI * 0.175
    rib.scale.set(1, 0.62, 1)
    rib.position.set(0, 1.38 - i * 0.03, -0.01)
    skel.add(rib)
  }
  skel.add(limb(V(0, 1.4, 0.07), V(0, 1.23, 0.08), 0.012, 0.014, boneMat))
  const pelvis = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.016, 8, 40), boneMat)
  pelvis.rotation.x = Math.PI / 2.3
  pelvis.scale.set(1, 0.7, 1)
  pelvis.position.set(0, 0.89, 0)
  skel.add(pelvis)
  for (const k of ['L', 'R']) {
    const { S, E, W, H, K, A } = J[k]
    const s = k === 'L' ? 1 : -1
    skel.add(limb(V(s * 0.02, 1.44, 0.04), S, 0.008, 0.008, boneMat))
    skel.add(limb(S, E, 0.013, 0.011, boneMat), limb(E, W, 0.01, 0.009, boneMat))
    skel.add(limb(H, K, 0.017, 0.014, boneMat), limb(K, A, 0.013, 0.011, boneMat))
    skel.add(blob(K.clone().add(V(0, 0, 0.035)), [0.022, 0.026, 0.012], boneMat))
  }
  root.add(skel)

  /* --- músculos --- */
  const muscleMats = {}
  const muscleMeshes = []
  const add = (key, mesh) => {
    mesh.userData.muscle = key
    muscleMeshes.push(mesh)
    root.add(mesh)
  }
  for (const key of Object.keys(MUSCLES)) muscleMats[key] = xray('#2fa8ff', { power: 1.6, base: 0.06, intensity: 0.5 })
  const M = (k) => muscleMats[k]
  for (const s of [-1, 1]) {
    const { S, E, W, H, K, A } = J[s < 0 ? 'R' : 'L']
    add('chest', blob(V(s * 0.085, 1.325, 0.1), [0.088, 0.07, 0.035], M('chest')))
    add('shoulders', blob(V(s * 0.215, 1.395, 0.0), [0.066, 0.072, 0.066], M('shoulders')))
    const ua = lerp(S, E, 0.52)
    add('biceps', blob(ua.clone().add(V(0, 0, 0.03)), [0.036, 0.095, 0.034], M('biceps'), S, E))
    add('triceps', blob(ua.clone().add(V(s * 0.005, 0.01, -0.032)), [0.038, 0.1, 0.034], M('triceps'), S, E))
    add('forearms', blob(lerp(E, W, 0.33), [0.036, 0.1, 0.034], M('forearms'), E, W))
    add('obliques', blob(V(s * 0.128, 1.06, 0.045), [0.04, 0.1, 0.055], M('obliques')))
    add('traps', blob(V(s * 0.085, 1.47, -0.045), [0.085, 0.045, 0.045], M('traps')))
    add('lats', blob(V(s * 0.12, 1.22, -0.075), [0.07, 0.145, 0.04], M('lats')))
    add('lowerback', blob(V(s * 0.045, 1.0, -0.085), [0.042, 0.09, 0.028], M('lowerback')))
    add('glutes', blob(V(s * 0.085, 0.855, -0.095), [0.088, 0.088, 0.062], M('glutes')))
    const th = lerp(H, K, 0.45)
    add('quads', blob(th.clone().add(V(s * 0.005, 0, 0.04)), [0.066, 0.175, 0.05], M('quads'), H, K))
    add('hamstrings', blob(th.clone().add(V(0, 0, -0.042)), [0.06, 0.17, 0.045], M('hamstrings'), H, K))
    add('adductors', blob(lerp(H, K, 0.3).add(V(-s * 0.05, 0, 0.0)), [0.032, 0.12, 0.04], M('adductors'), H, K))
    add('calves', blob(lerp(K, A, 0.3).add(V(0, 0, -0.035)), [0.046, 0.115, 0.045], M('calves'), K, A))
  }
  for (let r = 0; r < 3; r++) for (const s of [-1, 1]) add('abs', blob(V(s * 0.038, 1.15 - r * 0.07, 0.095), [0.034, 0.03, 0.022], M('abs')))
  add('abs', blob(V(0, 0.93, 0.09), [0.06, 0.04, 0.03], M('abs')))

  return { root, muscleMats, muscleMeshes, allMats: [shellMat, jointMat, boneMat, ...Object.values(muscleMats)] }
}

const COLORS = { fresh: '#2fa8ff', week: '#ffae3d', recovering: '#ff2d4b' }

export default function Body3D({ status = {}, height = 520 }) {
  const wrap = useRef(null)
  const api = useRef(null)
  const [hover, setHover] = useState(null)
  const [view, setView] = useState('front')

  useEffect(() => {
    const el = wrap.current
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor('#05070b', 1)
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50)
    camera.position.set(0, 1.0, 3.6)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, 0.92, 0)
    controls.enableDamping = true
    controls.enablePan = false
    controls.minDistance = 1.6
    controls.maxDistance = 5
    controls.autoRotate = true
    controls.autoRotateSpeed = 0.8

    const { root, muscleMats, muscleMeshes, allMats } = buildBody()
    scene.add(root)

    // plataforma
    const ringMat = xray('#7fdcff', { power: 0.5, base: 0.2, intensity: 0.25 })
    for (const [r, w] of [[0.42, 0.006], [0.55, 0.003], [0.7, 0.002]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + w, 96), ringMat)
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.001
      scene.add(ring)
    }
    const grid = new THREE.GridHelper(4, 40, '#123048', '#0b1a28')
    grid.material.transparent = true
    grid.material.opacity = 0.5
    scene.add(grid)
    // partículas
    const pg = new THREE.BufferGeometry()
    const pts = new Float32Array(600 * 3)
    for (let i = 0; i < 600; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.5 + Math.random() * 1.4
      pts.set([Math.cos(a) * r, Math.random() * 2.2, Math.sin(a) * r], i * 3)
    }
    pg.setAttribute('position', new THREE.BufferAttribute(pts, 3))
    const particles = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#4fc3ff', size: 0.008, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }))
    scene.add(particles)

    const composer = new EffectComposer(renderer)
    composer.addPass(new RenderPass(scene, camera))
    const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.55, 0.35, 0.12)
    composer.addPass(bloom)
    composer.addPass(new OutputPass())

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight
      renderer.setSize(w, h)
      composer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      if (!resized) {
        const dist = w / h < 0.8 ? 3.7 : 3.05
        camera.position.set(0, 1.05, dist)
        resized = true
      }
    }
    let resized = false
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    // hover
    const ray = new THREE.Raycaster()
    const mouse = new THREE.Vector2()
    let hovered = null
    const onMove = (e) => {
      const r = renderer.domElement.getBoundingClientRect()
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(mouse, camera)
      const hit = ray.intersectObjects(muscleMeshes, false)[0]
      const key = hit?.object.userData.muscle || null
      if (key !== hovered) {
        if (hovered) muscleMats[hovered].uniforms.uHover.value = 0
        hovered = key
        if (key) muscleMats[key].uniforms.uHover.value = 1
        setHover(key ? { key, x: e.clientX - r.left, y: e.clientY - r.top } : null)
      } else if (key) setHover({ key, x: e.clientX - r.left, y: e.clientY - r.top })
    }
    const onLeave = () => {
      if (hovered) muscleMats[hovered].uniforms.uHover.value = 0
      hovered = null
      setHover(null)
    }
    renderer.domElement.addEventListener('pointermove', onMove)
    renderer.domElement.addEventListener('pointerleave', onLeave)

    // entrada
    root.scale.setScalar(0.001)
    gsap.to(root.scale, { x: 1, y: 1, z: 1, duration: 1.4, ease: 'expo.out', delay: 0.15 })

    const t0 = performance.now()
    let raf
    const tick = () => {
      const t = (performance.now() - t0) / 1000
      const scanY = ((t * 0.28) % 1) * 1.95
      for (const m of allMats) { m.uniforms.uTime.value = t; m.uniforms.uScanY.value = scanY }
      particles.rotation.y = t * 0.03
      controls.update()
      composer.render()
      raf = requestAnimationFrame(tick)
    }
    tick()

    api.current = { muscleMats, controls, root }
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      renderer.domElement.removeEventListener('pointermove', onMove)
      renderer.domElement.removeEventListener('pointerleave', onLeave)
      controls.dispose()
      scene.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.() })
      composer.dispose?.()
      renderer.dispose()
      el.removeChild(renderer.domElement)
      api.current = null
    }
  }, [])

  // aplica estados musculares
  useEffect(() => {
    if (!api.current) return
    for (const [key, mat] of Object.entries(api.current.muscleMats)) {
      const st = status[key]
      const level = st?.level || 'fresh'
      const target = new THREE.Color(COLORS[level])
      gsap.to(mat.uniforms.uColor.value, { r: target.r, g: target.g, b: target.b, duration: 0.9 })
      const intensity = level === 'recovering' ? 0.9 + st.amount * 0.9 : level === 'week' ? 0.85 : 0.5
      gsap.to(mat.uniforms.uIntensity, { value: intensity, duration: 0.9 })
      gsap.to(mat.uniforms.uBase, { value: level === 'fresh' ? 0.06 : 0.22, duration: 0.9 })
      mat.uniforms.uPulse.value = level === 'recovering' ? 1 : 0
    }
  }, [status])

  const turn = (to) => {
    const a = api.current
    if (!a) return
    setView(to)
    a.controls.autoRotate = false
    const c = a.controls.object
    const dist = c.position.distanceTo(a.controls.target)
    const fromAng = Math.atan2(c.position.x - a.controls.target.x, c.position.z - a.controls.target.z)
    let toAng = to === 'front' ? 0 : to === 'back' ? Math.PI : to === 'side' ? Math.PI / 2 : fromAng
    if (toAng - fromAng > Math.PI) toAng -= Math.PI * 2
    if (fromAng - toAng > Math.PI) toAng += Math.PI * 2
    const o = { a: fromAng }
    gsap.to(o, {
      a: toAng, duration: 1.1, ease: 'power3.inOut',
      onUpdate: () => {
        c.position.x = a.controls.target.x + Math.sin(o.a) * dist
        c.position.z = a.controls.target.z + Math.cos(o.a) * dist
      },
    })
  }
  const spin = () => {
    if (!api.current) return
    api.current.controls.autoRotate = !api.current.controls.autoRotate
    setView(api.current.controls.autoRotate ? 'spin' : 'free')
  }

  const st = hover ? status[hover.key] : null
  return (
    <div className="body3d" style={{ height }}>
      <div ref={wrap} className="body3d-canvas" />
      <div className="body3d-hud">
        <span className="hud-tag">SCAN · RAIO-X</span>
        <div className="seg">
          {[['front', 'Frente'], ['back', 'Costas'], ['side', 'Lado']].map(([k, l]) => (
            <button key={k} className={view === k ? 'on' : ''} onClick={() => turn(k)}>{l}</button>
          ))}
          <button className={view === 'spin' ? 'on' : ''} onClick={spin} title="Girar">⟲</button>
        </div>
      </div>
      <div className="body3d-legend">
        <span><i style={{ background: COLORS.recovering }} />Recuperando — descanse</span>
        <span><i style={{ background: COLORS.week }} />Treinado nesta semana</span>
        <span><i style={{ background: COLORS.fresh }} />Pronto para treinar</span>
      </div>
      {hover && (
        <div className="body3d-tip" style={{ left: hover.x + 14, top: hover.y + 10 }}>
          <b>{MUSCLES[hover.key].label}</b>
          {!st && <span>Pronto para treinar</span>}
          {st?.level === 'recovering' && <span className="red">Recuperando · ~{Math.max(1, st.left)}h restantes</span>}
          {st?.level === 'week' && <span className="amber">Treinado nesta semana · recuperado</span>}
          {st?.weekSets > 0 && <span>{st.weekSets} séries nesta semana</span>}
          {st?.src && st.level === 'recovering' && <span className="dim">{st.src}</span>}
        </div>
      )}
    </div>
  )
}
