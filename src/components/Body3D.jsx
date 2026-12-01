import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import gsap from 'gsap'
import { MUSCLES } from '../lib/muscles'
import { xray } from './body3d/xray'
import { buildBody } from './body3d/procedural'
import { loadAnatomy, disposeAnatomy } from './body3d/anatomy'
import { setupLighting, applyFleshStatus, paintFlesh, createModeSwitch } from './body3d/flesh'

const COLORS = { fresh: '#2fa8ff', week: '#ffae3d', recovering: '#ff2d4b' }
const FLESH_DOT = '#b84e44' // "pronto" no modo Anatômico = cor natural do músculo
const MODE_KEY = 'sg:body3d-mode' // preferência do dispositivo, como o tema

function savedMode() {
  try { return localStorage.getItem(MODE_KEY) === 'anatomy' ? 'anatomy' : 'xray' } catch { return 'xray' }
}
const HEAD = 0.18 // o modelo vai até a base do crânio; a cabeça é só um contorno (topo = top + HEAD)
const PROC_SPAN = 1.79 // do chão ao topo da cabeça no corpo procedural

// brilho por estado. No modelo anatômico vários músculos se sobrepõem (mistura aditiva),
// então os estados "quentes" precisam de menos intensidade para não estourar no bloom.
const TONE = {
  proc: { fresh: 0.5, week: 0.85, hot: [0.9, 0.9], base: [0.06, 0.22] },
  anatomy: { fresh: 0.6, week: 0.75, hot: [0.42, 0.3], base: [0.06, 0.1] },
}

/** Pinta cada grupo muscular conforme o estado (recuperando / semana / pronto). */
function applyStatus(body, status, duration = 0.9) {
  const tone = TONE[body.tone]
  for (const key of Object.keys(MUSCLES)) {
    const st = status[key]
    const level = st?.level || 'fresh'
    const target = new THREE.Color(COLORS[level])
    const intensity = level === 'recovering' ? tone.hot[0] + st.amount * tone.hot[1] : tone[level]
    for (const mat of body.groups[key] || []) {
      const u = mat.uniforms
      const k = mat.userData.k ?? 1 // camadas profundas brilham menos
      gsap.to(u.uColor.value, { r: target.r, g: target.g, b: target.b, duration })
      gsap.to(u.uIntensity, { value: intensity * k, duration })
      gsap.to(u.uBase, { value: level === 'fresh' ? tone.base[0] : tone.base[1], duration })
      u.uPulse.value = level === 'recovering' ? 1 : 0
    }
  }
}

/** Estado nos dois modos: uniforms do raio-x e números do material realista. */
function applyAll(body, status, duration = 0.9) {
  applyStatus(body, status, duration)
  if (body.fleshGroups) applyFleshStatus(body.fleshGroups, status, duration)
}

function killTweens(mats) {
  for (const m of mats) gsap.killTweensOf([m.uniforms.uColor.value, m.uniforms.uIntensity, m.uniforms.uBase])
}

/** Contorno da cabeça sobre o modelo anatômico (que não inclui músculos da cabeça). */
function ghostHead(top, z) {
  const mat = xray('#7fdcff', { power: 2.4, base: 0.0, intensity: 0.34 })
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), mat)
  head.position.set(0, top + 0.07, z)
  head.scale.set(0.078, 0.108, 0.095)
  return { head, mat }
}

/**
 * Tooltip ao lado do ponteiro sem sair do card: à direita se couber, senão à esquerda,
 * senão encostado na borda. tw/th = tamanho do tooltip (estimado no 1º render, medido depois).
 */
function tipPos({ x, y, w, h }, tw = Math.min(260, w - 28), th = 130) {
  const horiz = x + 14 + tw <= w - 8 ? { left: x + 14 }
    : x - 14 - tw >= 8 ? { right: w - x + 14 }
      : { left: Math.max(8, w - tw - 8) }
  return { ...horiz, ...(y + 10 + th <= h - 8 ? { top: y + 10 } : { bottom: Math.min(h - y + 10, h - th - 8) }) }
}

function disposeTree(root) {
  root.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.() })
}

const NO_STATUS = {} // constante: um {} novo a cada render reaplicaria o estado sem motivo

export default function Body3D({ status = NO_STATUS, height = 520 }) {
  const wrap = useRef(null)
  const api = useRef(null)
  const statusRef = useRef(status)
  const [hover, setHover] = useState(null)
  const [view, setView] = useState('front')
  const [load, setLoad] = useState({ state: 'loading', pct: 0 })
  // modeRef = escolha do usuário (salva); mode = o que está na tela (rótulo, botões e legenda)
  const modeRef = useRef(null)
  if (modeRef.current === null) modeRef.current = savedMode()
  const [mode, setMode] = useState('xray')
  const tipRef = useRef(null)

  // reposiciona o tooltip com o tamanho real (texto do plano pode deixá-lo mais alto) antes de pintar
  useLayoutEffect(() => {
    const tip = tipRef.current
    if (!tip || !hover) return
    const pos = tipPos(hover, tip.offsetWidth, tip.offsetHeight)
    for (const k of ['left', 'right', 'top', 'bottom']) tip.style[k] = k in pos ? `${pos[k]}px` : ''
  }, [hover])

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

    const anim = { cam: null, turn: null, restore: null } // tweens de câmera e a restauração do modo, mortos no unmount

    // corpo procedural enquanto o modelo anatômico carrega (e se ele falhar)
    const proc = buildBody()
    scene.add(proc.root)
    const body = {
      root: proc.root,
      groups: Object.fromEntries(Object.entries(proc.muscleMats).map(([k, m]) => [k, [m]])),
      pickables: proc.muscleMeshes,
      tone: 'proc',
    }
    let animMats = proc.allMats // recebem uTime/uScanY a cada quadro
    applyAll(body, statusRef.current, 0)
    const lighting = setupLighting(scene, renderer)
    lighting.set(false)
    let modes = null // troca Raio-X ↔ Anatômico, criada quando o modelo chega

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
    // no celular o bloom pesa demais: desliga em telas estreitas
    const narrow = window.matchMedia('(max-width: 860px)')
    const syncBloom = () => { bloom.enabled = !narrow.matches }
    syncBloom()
    narrow.addEventListener('change', syncBloom)

    // enquadramento: corpo inteiro (com a cabeça) na área livre abaixo do HUD,
    // recalculado quando o card muda de tamanho ou o HUD quebra em duas linhas
    let span = PROC_SPAN
    const hudEl = el.parentElement.querySelector('.body3d-hud')
    const legendEl = el.parentElement.querySelector('.body3d-legend')
    const frameFor = () => {
      const w = el.clientWidth, h = el.clientHeight
      const top = hudEl ? hudEl.offsetTop + hudEl.offsetHeight + 10 : 60
      // em card estreito a legenda ocupa a largura das pernas: o corpo fica acima dela
      const bottom = legendEl && w < 520 ? h - legendEl.offsetTop + 8 : 12
      const avail = Math.max(0.35, (h - top - bottom) / h)
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      const halfV = (span / 2) / avail * 1.02
      const d = Math.max(halfV / tan, 0.38 / (tan * (w / h))) // 0.38 = meia largura com os braços e folga
      const ty = span / 2 + ((top - bottom) / 2 / h) * 2 * halfV // centro do corpo no meio da área livre
      return { r: d, ty, y: ty + 0.043 * d }
    }
    const setCamRadius = (r) => {
      const cur = Math.hypot(camera.position.x, camera.position.z) || 1
      camera.position.x *= r / cur
      camera.position.z *= r / cur
    }
    // anima até o enquadramento (raio horizontal, não x/z, para não brigar com a auto-rotação)
    const animateFrame = (f, duration) => {
      if (anim.cam) gsap.killTweensOf(anim.cam)
      gsap.killTweensOf(controls.target)
      controls.maxDistance = Math.max(5, f.r * 1.4) // antes do tween: o OrbitControls corta no máximo
      gsap.to(controls.target, { y: f.ty, duration, ease: 'power2.inOut' })
      const cam = { r: Math.hypot(camera.position.x, camera.position.z), y: camera.position.y }
      anim.cam = cam
      gsap.to(cam, {
        r: f.r, y: f.y, duration, ease: 'power2.inOut',
        onUpdate: () => { setCamRadius(cam.r); camera.position.y = cam.y },
      })
    }
    const applyFrame = (f) => {
      controls.target.y = f.ty
      setCamRadius(f.r)
      camera.position.y = f.y
      controls.maxDistance = Math.max(5, f.r * 1.4)
    }
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h)
      composer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      if (anim.turn) for (const t of gsap.getTweensOf(anim.turn)) t.progress(1) // giro usa o raio antigo
      const f = frameFor()
      if (anim.cam && gsap.isTweening(anim.cam)) animateFrame(f, 0.6) // no meio da troca: só muda o destino
      else applyFrame(f)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    if (hudEl) ro.observe(hudEl) // HUD muda de altura ao quebrar linha ou trocar o rótulo do modo
    resize()

    // hover: destaca o músculo sob o ponteiro (BVH no modelo anatômico)
    const ray = new THREE.Raycaster()
    ray.firstHitOnly = true
    const mouse = new THREE.Vector2()
    let hovered = null
    const setHovered = (mesh) => {
      const mark = (m, v) => {
        m.material.uniforms.uHover.value = v
        if (m.userData.twin) m.userData.twin.material.userData.hover = v // gêmeo do modo Anatômico
      }
      if (hovered) mark(hovered, 0)
      hovered = mesh
      if (mesh) mark(mesh, 1)
    }
    const onMove = (e) => {
      const r = renderer.domElement.getBoundingClientRect()
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(mouse, camera)
      const mesh = ray.intersectObjects(body.pickables, false)[0]?.object || null
      if (mesh !== hovered) setHovered(mesh)
      const u = mesh?.userData
      setHover(mesh ? { key: u.muscle, part: u.part, side: u.side, x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height } : null)
    }
    const onLeave = () => { setHovered(null); setHover(null) }
    renderer.domElement.addEventListener('pointermove', onMove)
    renderer.domElement.addEventListener('pointerleave', onLeave)

    // entrada
    proc.root.scale.setScalar(0.001)
    gsap.to(proc.root.scale, { x: 1, y: 1, z: 1, duration: 1.4, ease: 'expo.out', delay: 0.15 })

    // troca o procedural pelo modelo anatômico quando o .glb chegar
    const ac = new AbortController()
    let lastPct = -1
    loadAnatomy({
      signal: ac.signal,
      onProgress: (p) => {
        const pct = Math.floor(p * 100)
        if (pct !== lastPct) { lastPct = pct; setLoad({ state: 'loading', pct }) }
      },
    }).then((a) => {
      if (ac.signal.aborted) { disposeAnatomy(a.root); return }
      const zc = new THREE.Box3().setFromObject(a.root).getCenter(new THREE.Vector3()).z
      const { head, mat: headMat } = ghostHead(a.top, zc)
      a.root.add(head)
      setHovered(null)
      setHover(null)
      Object.assign(body, {
        root: a.root, groups: a.groups, pickables: a.pickables, tone: 'anatomy',
        fleshGroups: a.fleshGroups, fleshMats: a.fleshMats, fleshRoot: a.fleshRoot,
      })
      applyAll(body, statusRef.current, 0)
      scene.add(a.root)
      modes = createModeSwitch({ renderer, scene, bloom, lighting, anatomy: a, span: a.top + HEAD, onChange: setMode })
      // preferência salva: entra no Anatômico depois da animação de entrada, se o usuário
      // não tiver escolhido outra coisa nesse meio-tempo
      anim.restore = gsap.delayedCall(0.9, () => {
        if (!ac.signal.aborted && modeRef.current === 'anatomy') modes.set('anatomy')
      })
      animMats = [...proc.allMats, ...a.mats, headMat]
      // procedural some, anatômico cresce no lugar
      killTweens(proc.allMats)
      for (const m of proc.allMats) gsap.to(m.uniforms.uIntensity, { value: 0, duration: 0.5 })
      gsap.delayedCall(0.55, () => {
        if (ac.signal.aborted) return
        scene.remove(proc.root)
        disposeTree(proc.root)
        animMats = [...a.mats, headMat]
      })
      a.root.scale.setScalar(0.001)
      gsap.to(a.root.scale, { x: 1, y: 1, z: 1, duration: 1.2, ease: 'expo.out', delay: 0.2 })
      // reenquadra para a altura do modelo anatômico
      span = a.top + HEAD
      animateFrame(frameFor(), 1)
      setLoad({ state: 'ready', pct: 100 })
    }, (err) => {
      // só falhas de download/parse caem aqui; um erro na troca acima não vira "modo simplificado"
      if (ac.signal.aborted) return
      console.warn('[Body3D] modelo anatômico indisponível, usando o procedural:', err)
      setLoad({ state: 'error', pct: 0 })
    })

    // render só com o card visível e a aba em primeiro plano
    const t0 = performance.now()
    let raf = 0
    let onScreen = true
    const tick = () => {
      const t = (performance.now() - t0) / 1000
      const scanY = ((t * 0.28) % 1) * 1.95
      for (const m of animMats) { m.uniforms.uTime.value = t; m.uniforms.uScanY.value = scanY }
      if (body.fleshRoot?.visible) paintFlesh(body.fleshMats, t)
      particles.rotation.y = t * 0.03
      controls.update()
      composer.render()
      raf = requestAnimationFrame(tick)
    }
    const syncLoop = () => {
      const run = onScreen && !document.hidden
      if (run && !raf) raf = requestAnimationFrame(tick)
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0 }
    }
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; syncLoop() })
    io.observe(el)
    document.addEventListener('visibilitychange', syncLoop)
    syncLoop()

    api.current = { controls, body, anim, setMode: (to) => modes?.set(to) }
    // só em desenvolvimento: testar estados e vazamento de GPU pelo console, sem mexer nos dados
    if (import.meta.env.DEV) {
      window.__body3d = { status: (s) => applyAll(body, s, 0), memory: () => ({ ...renderer.info.memory }), body }
    }
    return () => {
      ac.abort()
      cancelAnimationFrame(raf)
      raf = 0
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', syncLoop)
      narrow.removeEventListener('change', syncBloom)
      renderer.domElement.removeEventListener('pointermove', onMove)
      renderer.domElement.removeEventListener('pointerleave', onLeave)
      anim.restore?.kill()
      gsap.killTweensOf([controls.target, camera.position, proc.root.scale, body.root.scale, anim.cam, anim.turn].filter(Boolean))
      scene.traverse((o) => {
        if (o.material?.uniforms) killTweens([o.material])
        o.geometry?.disposeBoundsTree?.()
      })
      killTweens(proc.allMats)
      if (body.fleshMats) gsap.killTweensOf(body.fleshMats.map((m) => m.userData))
      modes?.dispose()
      lighting.dispose()
      controls.dispose()
      disposeTree(scene)
      disposeTree(proc.root) // pode já ter saído da cena
      for (const pass of composer.passes) pass.dispose?.() // o composer não libera os passes (bloom = 11 render targets)
      composer.dispose()
      if (import.meta.env.DEV) { window.__body3dLastMemory = { ...renderer.info.memory }; delete window.__body3d }
      renderer.dispose()
      renderer.forceContextLoss()
      el.removeChild(renderer.domElement)
      api.current = null
    }
  }, [])

  // aplica estados musculares
  useEffect(() => {
    statusRef.current = status // o modelo anatômico chega depois e lê o estado mais recente
    if (api.current) applyAll(api.current.body, status)
  }, [status])

  const changeMode = (to) => {
    if (!api.current || load.state !== 'ready') return
    modeRef.current = to
    try { localStorage.setItem(MODE_KEY, to) } catch { /* modo privado: só não lembra */ }
    api.current.setMode(to)
  }

  const turn = (to) => {
    const a = api.current
    if (!a) return
    setView(to)
    a.controls.autoRotate = false
    // a aproximação da carga termina na hora; o giro anterior é cancelado (cliques seguidos não brigam)
    for (const t of gsap.getTweensOf([a.anim.cam, a.controls.target].filter(Boolean))) t.progress(1)
    if (a.anim.turn) gsap.killTweensOf(a.anim.turn)
    const c = a.controls.object
    const dist = Math.hypot(c.position.x - a.controls.target.x, c.position.z - a.controls.target.z)
    const fromAng = Math.atan2(c.position.x - a.controls.target.x, c.position.z - a.controls.target.z)
    let toAng = to === 'front' ? 0 : to === 'back' ? Math.PI : to === 'side' ? Math.PI / 2 : fromAng
    if (toAng - fromAng > Math.PI) toAng -= Math.PI * 2
    if (fromAng - toAng > Math.PI) toAng += Math.PI * 2
    const o = { a: fromAng }
    a.anim.turn = o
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
  const group = hover && MUSCLES[hover.key]
  const side = hover?.side === 'L' ? 'esquerdo' : hover?.side === 'R' ? 'direito' : ''
  return (
    <div className="body3d" style={{ height }}>
      <div ref={wrap} className="body3d-canvas" />
      <div className="body3d-hud">
        <div className="hud-left">
          <span className="hud-tag">
            {mode === 'anatomy' && load.state === 'ready' ? 'ANATÔMICO' : 'SCAN · RAIO-X'}
            {load.state === 'loading' && <em> · anatomia {load.pct}%</em>}
            {load.state === 'error' && <em title="Não foi possível carregar o modelo anatômico"> · modo simplificado</em>}
          </span>
          {load.state !== 'error' && (
            <div className="seg mode-seg" title={load.state === 'ready' ? '' : 'Disponível quando o modelo carregar'}>
              {[['xray', 'Raio-X'], ['anatomy', 'Anatômico']].map(([k, l]) => (
                <button key={k} className={mode === k ? 'on' : ''} disabled={load.state !== 'ready'} onClick={() => changeMode(k)}>{l}</button>
              ))}
            </div>
          )}
        </div>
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
        <span><i style={{ background: mode === 'anatomy' && load.state === 'ready' ? FLESH_DOT : COLORS.fresh }} />Pronto para treinar</span>
      </div>
      {hover && (
        <div className="body3d-tip" ref={tipRef} style={tipPos(hover)}>
          <b>{hover.part || group?.label}</b>
          {hover.part && <span className="dim">{group ? group.label : 'Fora dos grupos de treino'}{side && ` · ${side}`}</span>}
          {group && !st && <span>Pronto para treinar</span>}
          {st?.level === 'recovering' && <span className="red">Recuperando · ~{Math.max(1, st.left)}h restantes</span>}
          {st?.level === 'week' && <span className="amber">Treinado nesta semana · recuperado</span>}
          {st?.weekSets > 0 && <span>{st.weekSets} séries nesta semana</span>}
          {st?.src && st.level === 'recovering' && <span className="dim">{st.src}</span>}
        </div>
      )}
    </div>
  )
}
