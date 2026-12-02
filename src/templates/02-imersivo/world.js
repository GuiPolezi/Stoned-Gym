import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import gsap from 'gsap'
import { MUSCLES } from '../../lib/muscles'
import { buildBody } from '../../components/body3d/procedural'
import { loadAnatomy, disposeAnatomy } from '../../components/body3d/anatomy'
import { xray } from '../../components/body3d/xray'

/*
 * O "mundo" do T02: uma cena única e persistente. Trocar de rota não recarrega nada; a câmera
 * voa por um trilho (CatmullRom) até a estação da tela. Reaproveita o corpo do app (procedural
 * enquanto o .glb baixa, depois o anatômico em raio-x) e soma o anel de partículas da corrida
 * no chão e os anéis de sonar nos músculos em recuperação.
 *
 * motion-pages: câmera p += (t − p)·0.07, névoa com a cor do fundo, um único loop.
 * build-awwwards: um canvas, uma responsabilidade; DPR ≤ 2 (≤ 1,5 no celular); bloom só no
 * desktop e em meia resolução; pausa com a aba oculta; perda de contexto → poster em HTML;
 * dispose completo. `still` (reduced motion): sem voo nem tempo correndo; desenha só quando
 * algo muda.
 */

export const VOID = '#03070a'
const C = { fresh: '#8fd6cc', week: '#ffc46b', hot: '#ff5d3a', aqua: '#4ff0d0', dim: '#2a5a53', focus: '#ffc46b' }
const TONE = { fresh: 0.42, week: 0.72, hot: [0.4, 0.32], base: [0.05, 0.1] }
const RING_N = 4000
const RING_R = 1.25
const SONAR_MAX = 4

/** Estações da câmera. shift = onde o corpo fica na largura da tela (0 = centro, + = direita). */
const STATIONS = {
  home: { pos: [1.0, 1.15, 3.1], look: [0, 0.95, 0], shift: 0.1 },
  run: { pos: [0.35, 4.6, 3.3], look: [0, 0.15, 0], shift: 0.16 },
  legacy: { pos: [-0.6, 1.0, 5.6], look: [0, 0.9, 0], shift: 0 },
}
/** Treinos: a câmera percorre um arco em volta do corpo conforme o scroll pelos 7 dias. */
const railPos = (p) => {
  const a = -1.05 + p * 2.1
  return [Math.sin(a) * 3.3, 1.15 - Math.sin(p * Math.PI) * 0.25, Math.cos(a) * 3.3]
}

const ringVert = /* glsl */ `
attribute float aT; attribute float aSeed;
uniform float uProg; uniform float uTime; uniform float uPx;
varying float vOn; varying float vTw;
void main(){
  vOn = step(aT, uProg);
  vTw = 0.65 + 0.35 * sin(uTime * 1.6 + aSeed * 40.0);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uPx * (vOn > 0.5 ? 6.0 : 3.2) * (3.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`
const ringFrag = /* glsl */ `
uniform vec3 uOn; uniform vec3 uOff;
varying float vOn; varying float vTw;
void main(){
  vec2 d = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.15, length(d));
  vec3 col = mix(uOff, uOn * vTw, vOn);
  gl_FragColor = vec4(col * a, a);
}`

function buildRing() {
  const pos = new Float32Array(RING_N * 3), t = new Float32Array(RING_N), seed = new Float32Array(RING_N)
  for (let i = 0; i < RING_N; i++) {
    const f = i / RING_N
    const a = -Math.PI / 2 + f * Math.PI * 2 // começa atrás do corpo (alto da tela, longe do dock) e corre no sentido horário
    const r = RING_R + (Math.random() + Math.random() - 1) * 0.06
    pos.set([Math.cos(a) * r, 0.004 + Math.random() * 0.01, Math.sin(a) * r], i * 3)
    t[i] = f
    seed[i] = Math.random()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aT', new THREE.BufferAttribute(t, 1))
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  const m = new THREE.ShaderMaterial({
    vertexShader: ringVert, fragmentShader: ringFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uProg: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 }, uOn: { value: new THREE.Color(C.aqua) }, uOff: { value: new THREE.Color(C.dim) } },
  })
  return new THREE.Points(g, m)
}

/** Ponto de ancoragem de cada grupo: centro das malhas do lado +x (o hotspot fica sobre um músculo de verdade). */
function anchorsOf(meshes) {
  const boxes = {}
  const b = new THREE.Box3()
  for (const m of meshes) {
    const k = m.userData.muscle
    if (!MUSCLES[k]) continue
    m.updateWorldMatrix(true, false)
    b.setFromObject(m)
    const c = b.getCenter(new THREE.Vector3())
    if (c.x < -0.01) continue
    ;(boxes[k] ||= new THREE.Box3()).union(b)
  }
  return Object.fromEntries(Object.entries(boxes).map(([k, box]) => [k, box.getCenter(new THREE.Vector3())]))
}

export function createWorld(canvas, { still = false, modelUrl, sex = 'm', onLost, onReady } = {}) {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  } catch {
    return null
  }
  const narrow = window.matchMedia('(max-width: 860px)')
  const dprMax = () => (narrow.matches ? 1.5 : 2)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprMax()))
  renderer.setClearColor(VOID, 1)

  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(VOID, 0.11)
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60)
  camera.position.set(...STATIONS.home.pos)

  // corpo: procedural na hora, anatômico quando chegar
  const proc = buildBody()
  scene.add(proc.root)
  const body = {
    root: proc.root, tone: 'proc',
    groups: Object.fromEntries(Object.entries(proc.muscleMats).map(([k, m]) => [k, [m]])),
    mats: proc.allMats, anchors: anchorsOf(proc.muscleMeshes),
  }
  let anat = null

  // chão: anel de partículas do mês + duas linhas finas
  const ring = buildRing()
  scene.add(ring)
  const lineMat = xray(C.aqua, { power: 0.5, base: 0.2, intensity: 0.16 })
  for (const [r, w] of [[0.48, 0.004], [1.42, 0.002]]) {
    const l = new THREE.Mesh(new THREE.RingGeometry(r, r + w, 128), lineMat)
    l.rotation.x = -Math.PI / 2
    scene.add(l)
  }
  // poeira
  const dg = new THREE.BufferGeometry()
  const dp = new Float32Array(500 * 3)
  for (let i = 0; i < 500; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * 2.4
    dp.set([Math.cos(a) * r, Math.random() * 2.6, Math.sin(a) * r], i * 3)
  }
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3))
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: C.fresh, size: 0.008, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }))
  scene.add(dust)

  // anéis de sonar: 2 por músculo em recuperação (fases opostas), voltados para a câmera
  const sonarGeo = new THREE.RingGeometry(0.03, 0.034, 48)
  const sonars = Array.from({ length: SONAR_MAX * 2 }, (_, i) => {
    const m = new THREE.Mesh(sonarGeo, new THREE.MeshBasicMaterial({ color: C.hot, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))
    m.visible = false
    m.userData.phase = (i % 2) * 0.5
    scene.add(m)
    return m
  })

  // pós: bloom em meia resolução, só no desktop
  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.4, 0.1)
  const bloomSize = bloom.setSize.bind(bloom)
  bloom.setSize = (w, h) => bloomSize(Math.max(1, w >> 1), Math.max(1, h >> 1))
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  // ---------- estado ----------
  let status = {}
  let focus = null // Treinos: músculos do dia em foco (o resto apaga)
  let shift = STATIONS.home.shift
  const look = new THREE.Vector3(...STATIONS.home.look)
  const lookTo = look.clone()
  const target = new THREE.Vector3(...STATIONS.home.pos)
  let station = 'home', rail = 0, flight = null, shiftTo = shift
  const pointer = { x: 0, y: 0 }
  let dirty = true, raf = 0, lost = false, disposed = false
  const t0 = performance.now()
  const hot = [] // grupos em recuperação (sonar)

  const tw = (obj, vars) => (still ? gsap.set(obj, vars) : gsap.to(obj, { ...vars, overwrite: 'auto' }))
  const paint = (dur = 0.8) => {
    const tone = TONE
    for (const key of Object.keys(MUSCLES)) {
      const st = status[key]
      const level = st?.level || 'fresh'
      const inFocus = focus ? focus.includes(key) : null
      let color = C[level === 'recovering' ? 'hot' : level], intensity = level === 'recovering' ? tone.hot[0] + (st.amount || 0) * tone.hot[1] : tone[level]
      let base = tone.base[level === 'fresh' ? 0 : 1], pulse = level === 'recovering' ? 1 : 0
      if (inFocus === true) { color = C.focus; intensity = 0.95; base = 0.14; pulse = 0 }
      else if (inFocus === false) { intensity *= 0.32; pulse = 0 }
      const c = new THREE.Color(color)
      for (const mat of body.groups[key] || []) {
        const u = mat.uniforms, k = mat.userData.k ?? 1
        if (still) { u.uColor.value.copy(c); u.uIntensity.value = intensity * k; u.uBase.value = base }
        else {
          gsap.to(u.uColor.value, { r: c.r, g: c.g, b: c.b, duration: dur, overwrite: 'auto' })
          gsap.to(u.uIntensity, { value: intensity * k, duration: dur, overwrite: 'auto' })
          gsap.to(u.uBase, { value: base, duration: dur, overwrite: 'auto' })
        }
        u.uPulse.value = pulse
      }
    }
    hot.length = 0
    if (!focus) {
      for (const [k, st] of Object.entries(status)) if (st.level === 'recovering' && body.anchors[k]) hot.push(k)
      hot.sort((a, b) => status[b].amount - status[a].amount).splice(SONAR_MAX)
    }
    dirty = true
  }

  // ---------- câmera ----------
  const stationPos = (s) => (s === 'gym' ? railPos(rail) : STATIONS[s]?.pos || STATIONS.home.pos)
  const stationLook = (s) => (s === 'gym' ? [0, 0.95, 0] : STATIONS[s]?.look || STATIONS.home.look)
  const stationShift = (s) => (s === 'gym' ? 0.2 : STATIONS[s]?.shift ?? 0)
  const goTo = (s) => {
    if (s === station && !flight) return
    station = s
    const to = new THREE.Vector3(...stationPos(s))
    lookTo.set(...stationLook(s))
    shiftTo = stationShift(s)
    flight?.kill()
    flight = null
    if (still) { camera.position.copy(to); target.copy(to); look.copy(lookTo); shift = shiftTo; dirty = true; return }
    // trilho: de onde está, por um ponto alto e afastado, até a estação
    const from = camera.position.clone()
    const mid = from.clone().add(to).multiplyScalar(0.5)
    mid.setLength(Math.max(from.length(), to.length()) * 1.18)
    mid.y = Math.max(from.y, to.y) + 0.5
    const curve = new THREE.CatmullRomCurve3([from, mid, to], false, 'centripetal')
    const lookFrom = look.clone(), shiftFrom = shift
    const st = { u: 0 }
    flight = gsap.to(st, {
      u: 1, duration: 1.6, ease: 't2-flight',
      onUpdate: () => {
        curve.getPoint(st.u, camera.position)
        look.lerpVectors(lookFrom, lookTo, st.u)
        shift = shiftFrom + (shiftTo - shiftFrom) * st.u
      },
      onComplete: () => { flight = null; target.copy(camera.position) },
    })
  }

  // ---------- tamanho, ponteiro, loop ----------
  let W = 1, H = 1
  const resize = () => {
    W = canvas.clientWidth || window.innerWidth
    H = canvas.clientHeight || window.innerHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprMax()))
    renderer.setSize(W, H, false)
    composer.setPixelRatio(renderer.getPixelRatio()) // o composer guarda o DPR da criação; sem isto o teto de 1,5 não o alcança
    composer.setSize(W, H)
    camera.aspect = W / H
    camera.updateProjectionMatrix()
    ring.material.uniforms.uPx.value = renderer.getPixelRatio() * Math.min(1.4, H / 700)
    bloom.enabled = !narrow.matches
    dirty = true
  }
  const onPointer = (e) => {
    pointer.x = (e.clientX / W) * 2 - 1
    pointer.y = (e.clientY / H) * 2 - 1
  }

  const anchorsOut = new THREE.Vector3()
  let onFrame = null // (project) => void — o HUD reposiciona os hotspots
  const project = (key) => {
    const a = body.anchors[key]
    if (!a) return null
    anchorsOut.copy(a).project(camera)
    return { x: (anchorsOut.x * 0.5 + 0.5) * W, y: (-anchorsOut.y * 0.5 + 0.5) * H, front: anchorsOut.z < 1 }
  }

  const frame = () => {
    raf = 0
    if (lost || disposed) return
    const t = still ? 0 : (performance.now() - t0) / 1000
    if (!flight) {
      const base = stationPos(station)
      target.set(base[0] + (still ? 0 : pointer.x * 0.12), base[1] - (still ? 0 : pointer.y * 0.06), base[2])
      const k = still ? 1 : 0.07
      camera.position.lerp(target, k)
      look.lerp(lookTo, k)
      shift += (shiftTo - shift) * k
    }
    camera.lookAt(look)
    // corpo deslocado na tela sem mexer na câmera (o HUD fica do outro lado)
    const s = narrow.matches ? 0 : shift
    camera.setViewOffset(W, H, -s * W, 0, W, H)
    const scanY = ((t * 0.28) % 1) * 1.95
    for (const m of body.mats) { m.uniforms.uTime.value = t; m.uniforms.uScanY.value = scanY }
    ring.material.uniforms.uTime.value = t
    dust.rotation.y = t * 0.025
    sonars.forEach((m, i) => {
      const key = hot[i >> 1]
      m.visible = !!key && !still && station === 'home' && !focus
      if (!m.visible) return
      const ph = (t * 0.55 + m.userData.phase) % 1
      m.position.copy(body.anchors[key])
      m.quaternion.copy(camera.quaternion)
      m.scale.setScalar(1 + ph * 2.2)
      m.material.opacity = (1 - ph) * 0.5
    })
    composer.render()
    onFrame?.(project)
    dirty = false
    loop()
  }
  const loop = () => {
    if (raf || lost || disposed || document.hidden) return
    if (still && !dirty) return // reduced motion: desenha só quando algo muda
    raf = requestAnimationFrame(frame)
  }
  const invalidate = () => { dirty = true; loop() }

  const onVis = () => loop()
  const onLostCtx = (e) => { e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0; onLost?.() }
  window.addEventListener('resize', resize)
  window.addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', onVis)
  canvas.addEventListener('webglcontextlost', onLostCtx)
  narrow.addEventListener('change', resize)
  resize()

  // entrada do corpo
  if (!still) { proc.root.scale.setScalar(0.001); gsap.to(proc.root.scale, { x: 1, y: 1, z: 1, duration: 1.4, ease: 'expo.out', delay: 0.2 }) }

  const ac = new AbortController()
  loadAnatomy({ signal: ac.signal, ...(modelUrl ? { url: modelUrl } : {}) }).then((a) => {
    if (ac.signal.aborted || disposed) { disposeAnatomy(a.root); return }
    anat = a
    a.setSex(sex)
    Object.assign(body, { root: a.root, groups: a.groups, mats: a.mats, tone: 'anatomy', anchors: anchorsOf(a.meshes) })
    scene.add(a.root)
    for (const m of proc.allMats) gsap.to(m.uniforms.uIntensity, { value: 0, duration: still ? 0 : 0.5 })
    gsap.delayedCall(still ? 0 : 0.55, () => {
      if (disposed) return
      scene.remove(proc.root)
      proc.root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() })
      invalidate()
    })
    if (!still) { a.root.scale.setScalar(0.001); gsap.to(a.root.scale, { x: 1, y: 1, z: 1, duration: 1.2, ease: 'expo.out', delay: 0.2 }) }
    paint(0)
    onReady?.()
  }, () => { if (!disposed && !ac.signal.aborted) onReady?.('simplified') }) // sem o .glb: fica o procedural (abortado no dispose: silêncio)

  paint(0)
  loop()

  return {
    // depois do dispose os setters não fazem nada (nada de tween em material liberado)
    setStatus(s) { if (disposed) return; status = s || {}; paint() },
    setFocus(keys) { if (disposed) return; focus = keys && keys.length ? keys : null; paint(0.5) },
    setStation(s) { if (!disposed) goTo(s) },
    setRail(p) { if (disposed) return; rail = Math.min(1, Math.max(0, p)); invalidate() },
    setRun(p) { if (disposed) return; tw(ring.material.uniforms.uProg, { value: Math.min(1, Math.max(0, p)), duration: 1.4, ease: 't2-enter', onUpdate: invalidate }); invalidate() },
    setSex(s) {
      if (disposed) return
      sex = s // vale também para o .glb que ainda está baixando (o .then usa o valor mais recente)
      if (!anat) return
      anat.setSex(s)
      // âncoras na escala de repouso: durante o tween de entrada o corpo ainda está em ~0,001
      const sc = anat.root.scale.x
      anat.root.scale.setScalar(1)
      body.anchors = anchorsOf(anat.meshes)
      anat.root.scale.setScalar(sc)
      anat.root.updateMatrixWorld(true)
      invalidate()
    },
    setOnFrame(fn) { onFrame = fn; invalidate() },
    invalidate,
    memory: () => ({ ...renderer.info.memory }),
    dispose() {
      disposed = true
      ac.abort()
      cancelAnimationFrame(raf)
      flight?.kill()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVis)
      canvas.removeEventListener('webglcontextlost', onLostCtx)
      narrow.removeEventListener('change', resize)
      gsap.killTweensOf([proc.root.scale, body.root.scale, ring.material.uniforms.uProg])
      scene.traverse((o) => {
        const m = o.material
        if (m?.uniforms?.uColor) gsap.killTweensOf([m.uniforms.uColor.value, m.uniforms.uIntensity, m.uniforms.uBase])
        o.geometry?.disposeBoundsTree?.()
      })
      for (const m of proc.allMats) gsap.killTweensOf(m.uniforms.uIntensity)
      scene.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.() })
      proc.root.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.() })
      sonarGeo.dispose()
      for (const p of composer.passes) p.dispose?.()
      composer.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
