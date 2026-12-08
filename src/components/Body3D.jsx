import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js'
import gsap from 'gsap'
import { MUSCLES } from '../lib/muscles'
import { xray, setInk } from './body3d/xray'
import { buildBody } from './body3d/procedural'
import { loadAnatomy, disposeAnatomy } from './body3d/anatomy'
import { setupLighting, applyFleshStatus, paintFlesh, createModeSwitch } from './body3d/flesh'
import { createPicking } from './body3d/picking'
import { heatColor, HEAT_CSS, heatPos } from './body3d/heat'
import MuscleCard, { StatusLines } from './body3d/MuscleCard'
import { useTheme } from '../lib/theme'

const COLORS = { fresh: '#2fa8ff', week: '#ffae3d', recovering: '#ff2d4b' }
const FLESH_DOT = '#b84e44' // "pronto" no modo Anatômico = cor natural do músculo
const INK_FRESH = '#237cbd' // "pronto" no raio-x em tinta (fresh × 0,74 do shader)
const MODE_KEY = 'sg:body3d-mode' // preferência do dispositivo, como o tema

function savedMode() {
  try { return localStorage.getItem(MODE_KEY) === 'anatomy' ? 'anatomy' : 'xray' } catch { return 'xray' }
}
const HEAD = 0.01 // folga acima do crânio no enquadramento (o modelo inclui a cabeça e o rosto)
const PROC_SPAN = 1.79 // do chão ao topo da cabeça no corpo procedural

// brilho por estado. No modelo anatômico vários músculos se sobrepõem (mistura aditiva),
// então os estados "quentes" precisam de menos intensidade para não estourar no bloom.
const TONE = {
  proc: { fresh: 0.5, week: 0.85, hot: [0.9, 0.9], base: [0.06, 0.22] },
  anatomy: { fresh: 0.6, week: 0.75, hot: [0.42, 0.3], base: [0.06, 0.1] },
}

/** Alvo de cor/brilho de um grupo: estado (recuperando / semana / pronto) ou volume da semana. */
function lookFor(tone, st, paint) {
  if (paint === 'volume') {
    const sets = st?.weekSets || 0
    return { color: heatColor(sets), intensity: sets ? tone.week : tone.fresh * 0.8, base: tone.base[sets ? 1 : 0], pulse: 0 }
  }
  const level = st?.level || 'fresh'
  return {
    color: new THREE.Color(COLORS[level]),
    intensity: level === 'recovering' ? tone.hot[0] + st.amount * tone.hot[1] : tone[level],
    base: tone.base[level === 'fresh' ? 0 : 1],
    pulse: level === 'recovering' ? 1 : 0,
  }
}

/** Pinta cada grupo muscular do raio-x conforme body.paint ('state' | 'volume'). */
function applyStatus(body, status, duration = 0.9) {
  const tone = TONE[body.tone]
  for (const key of Object.keys(MUSCLES)) {
    const { color, intensity, base, pulse } = lookFor(tone, status[key], body.paint)
    for (const mat of body.groups[key] || []) {
      const u = mat.uniforms
      const k = mat.userData.k ?? 1 // camadas profundas brilham menos
      gsap.to(u.uColor.value, { r: color.r, g: color.g, b: color.b, duration, overwrite: 'auto' })
      gsap.to(u.uIntensity, { value: intensity * k, duration, overwrite: 'auto' })
      gsap.to(u.uBase, { value: base, duration, overwrite: 'auto' })
      u.uPulse.value = pulse
    }
  }
}

/** Estado nos dois modos: uniforms do raio-x e números do material realista. */
function applyAll(body, status, duration = 0.9) {
  applyStatus(body, status, duration)
  if (body.fleshGroups) applyFleshStatus(body.fleshGroups, status, duration, body.paint)
}

function killTweens(mats) {
  for (const m of mats) gsap.killTweensOf([m.uniforms.uColor.value, m.uniforms.uIntensity, m.uniforms.uBase])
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

/** WebGL disponível? Testado uma vez (o contexto de teste é liberado na hora). */
let webglOk = null
function hasWebGL() {
  if (webglOk !== null) return webglOk
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl')
    webglOk = !!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { webglOk = false }
  return webglOk
}

const NO_STATUS = {} // constante: um {} novo a cada render reaplicaria o estado sem motivo
const LAYERS = [['sup', 'Superf.', 'Músculos superficiais'], ['deep', 'Prof.', 'Músculos profundos'], ['tendon', 'Tendões', 'Tendões e aponeuroses']]
const ALL_LAYERS = { sup: true, deep: true, tendon: true }

/**
 * Props opcionais (usadas pelos templates de design; o padrão é o comportamento da Home):
 * className (classe extra no card), clearColor (fundo da cena), autoRotate,
 * still (reduced motion: sem giro, sem varredura animada, entradas e câmera instantâneas),
 * highlight (chave de grupo a contornar quando não há hover/seleção), onHoverGroup(chave|null),
 * modelUrl (caminho do .glb quando a página não está na raiz).
 * surface: 'card' (cartão escuro, padrão) | 'float' (Home: sem cartão, a cena usa o fundo da página e
 * acompanha o tema — no claro o raio-x vira "tinta"; legenda + Raio-X/Anatômico sempre visíveis e
 * os demais controles aparecem ao passar o mouse).
 */
export default function Body3D({
  status = NO_STATUS, exercises = NO_STATUS, onPlan, height = 520, sex = 'm',
  className = '', clearColor = '#05070b', autoRotate = true, still = false, highlight = null, onHoverGroup, modelUrl,
  startMode, // 'xray' | 'anatomy': abre neste modo sem gravar a preferência (padrão: a salva no aparelho)
  persistMode = true, // false: trocar o modo vale só nesta montagem (prévias não gravam a preferência do app)
  surface = 'card',
}) {
  const wrap = useRef(null)
  const api = useRef(null)
  const statusRef = useRef(status)
  const stillRef = useRef(still)
  const highlightRef = useRef(highlight)
  const onHoverGroupRef = useRef(onHoverGroup)
  const theme = useTheme()
  const themeRef = useRef(theme)
  const float = surface === 'float'
  const dockRef = useRef(null) // controles extras do modo float (aparecem no hover)
  // props lidas pela cena a cada quadro (refs atualizados depois do render, não durante)
  useLayoutEffect(() => {
    stillRef.current = still
    highlightRef.current = highlight
    onHoverGroupRef.current = onHoverGroup
    themeRef.current = theme
  })
  const opts = useRef({ clearColor, autoRotate, modelUrl, float }) // lidos só ao montar a cena
  const [gen, setGen] = useState(0) // recria a cena depois de uma perda de contexto WebGL
  // null | { kind: 'lost' (o navegador liberou a GPU) | 'nogl' (sem WebGL), poster: dataURL | null }
  const [lost, setLost] = useState(() => (hasWebGL() ? null : { kind: 'nogl', poster: null }))
  const posterRef = useRef(null) // quadro capturado depois da carga, mostrado se o contexto cair
  const sexRef = useRef(sex) // o modelo anatômico chega depois e aplica o sexo atual
  const [hover, setHover] = useState(null)
  const [view, setView] = useState('front')
  const [load, setLoad] = useState({ state: 'loading', pct: 0 })
  // modeRef = escolha do usuário (salva); mode = o que está na tela (rótulo, botões e legenda)
  const modeRef = useRef(null)
  if (modeRef.current === null) modeRef.current = startMode === 'anatomy' || startMode === 'xray' ? startMode : savedMode()
  const [mode, setMode] = useState('xray')
  const tipRef = useRef(null)
  const [sel, setSel] = useState(null) // músculo fixado pelo clique/toque
  const [paint, setPaint] = useState('state') // 'state' = recuperação · 'volume' = mapa de calor
  const [layers, setLayers] = useState(ALL_LAYERS)
  const layersRef = useRef(ALL_LAYERS) // o modelo anatômico chega depois e aplica as camadas atuais

  // reposiciona o tooltip com o tamanho real (texto do plano pode deixá-lo mais alto) antes de pintar
  useLayoutEffect(() => {
    const tip = tipRef.current
    if (!tip || !hover) return
    const pos = tipPos(hover, tip.offsetWidth, tip.offsetHeight)
    for (const k of ['left', 'right', 'top', 'bottom']) tip.style[k] = k in pos ? `${pos[k]}px` : ''
  }, [hover])

  useEffect(() => {
    const el = wrap.current
    const { clearColor: bg, autoRotate: spinOn, modelUrl: url, float: floating } = opts.current
    const dur = (d) => (stillRef.current ? 0 : d) // reduced motion: estado final na hora
    if (!hasWebGL()) return undefined // aviso já está na tela (estado inicial)
    let renderer
    try {
      // float: canvas transparente, a página aparece atrás (ver applyTheme)
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: floating, powerPreference: 'high-performance' })
    } catch (err) {
      console.warn('[Body3D] WebGL indisponível:', err)
      queueMicrotask(() => setLost({ kind: 'nogl', poster: null }))
      return undefined
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(bg, 1)
    el.appendChild(renderer.domElement)
    // perda de contexto (GPU reiniciada, aba em segundo plano no celular…): para o loop e oferece recriar
    let contextLost = false
    const onContextLost = (e) => {
      e.preventDefault()
      contextLost = true
      cancelAnimationFrame(raf)
      raf = 0
      setLost({ kind: 'lost', poster: posterRef.current })
    }
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50)
    camera.position.set(0, 1.0, 3.6)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, 0.92, 0)
    controls.enableDamping = true
    controls.enablePan = false
    // float (Início): sem zoom — a distância é a do enquadramento (corpo inteiro) e a roda do mouse
    // rola a página (o OrbitControls só chama preventDefault no wheel com o zoom ligado)
    controls.enableZoom = !floating
    // float no toque: deslizar na vertical sobre o corpo rola a página (o OrbitControls põe touch-action: none);
    // arrastar na horizontal continua girando o corpo
    if (floating) renderer.domElement.style.touchAction = 'pan-y'
    controls.minDistance = 1.6
    controls.maxDistance = 5
    controls.autoRotate = spinOn && !stillRef.current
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
      paint: 'state',
    }
    let animMats = proc.allMats // recebem uTime/uScanY a cada quadro
    applyAll(body, statusRef.current, 0)
    const lighting = setupLighting(scene, renderer)
    lighting.set(false)
    let modes = null // troca Raio-X ↔ Anatômico, criada quando o modelo chega
    let anat = null // modelo anatômico carregado (troca de sexo)

    // plataforma
    const ringMat = xray('#7fdcff', { power: 0.5, base: 0.2, intensity: 0.25 })
    const rings = []
    for (const [r, w] of [[0.42, 0.006], [0.55, 0.003], [0.7, 0.002]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + w, 96), ringMat)
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.001
      scene.add(ring)
      rings.push(ring)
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
    // contorno do músculo sob o ponteiro / selecionado (só renderiza quando há alvo)
    const outline = new OutlinePass(new THREE.Vector2(512, 512), scene, camera)
    Object.assign(outline, { edgeStrength: 3.2, edgeGlow: 0, edgeThickness: 1, enabled: false })
    outline.visibleEdgeColor.set('#d8fbff')
    outline.hiddenEdgeColor.set('#3f8fb0')
    composer.addPass(outline)
    composer.addPass(new OutputPass())
    // no celular o bloom pesa demais: desliga em telas estreitas
    const narrow = window.matchMedia('(max-width: 860px)')
    let ink = false // float + tema claro: raio-x em tinta, sem bloom (o bloom estoura o fundo branco)
    const syncBloom = () => { bloom.enabled = !narrow.matches && !ink }
    syncBloom()
    narrow.addEventListener('change', syncBloom)

    // Superfície "float" (Home): sem cartão, o canvas é transparente e a página aparece atrás (limpar com a
    // cor da página não serve: depois do pós-processamento ela sai mais clara que o fundo e mostra a borda).
    // No tema claro o brilho aditivo do raio-x sumiria no branco: os materiais viram "tinta" (mistura normal)
    // e o bloom sai. O contorno troca para traço escuro com mistura normal pelo mesmo motivo.
    // Grade e partículas ficam desligadas no float nos DOIS temas: sobre a página elas viravam ruído
    // (no escuro, pontos e linhas azuis em volta do corpo). Os anéis do chão saem no escuro pelo mesmo
    // motivo (brilho aditivo tracejado) e ficam no claro, onde viram um traço fino de tinta.
    // Tudo continua na superfície "card".
    const applyTheme = (t) => {
      if (!floating) return
      ink = t === 'light'
      const pageBg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || bg
      renderer.setClearColor(pageBg, 0)
      scene.traverse((o) => setInk(o.material, ink))
      grid.visible = false
      particles.visible = false
      for (const ring of rings) ring.visible = ink
      outline.overlayMaterial.blending = ink ? THREE.NormalBlending : THREE.AdditiveBlending
      outline.visibleEdgeColor.set(ink ? '#0d1117' : '#d8fbff')
      outline.hiddenEdgeColor.set(ink ? '#5b6779' : '#3f8fb0')
      syncBloom()
    }
    applyTheme(themeRef.current)

    // enquadramento: corpo inteiro (com a cabeça) na área livre abaixo do HUD,
    // recalculado quando o card muda de tamanho ou o HUD quebra em duas linhas
    let span = PROC_SPAN
    const hudEl = el.parentElement.querySelector('.body3d-hud')
    const footEl = el.parentElement.querySelector('.body3d-foot')
    const frameFor = () => {
      const w = el.clientWidth, h = el.clientHeight
      const top = hudEl ? hudEl.offsetTop + hudEl.offsetHeight + 10 : 60
      // em card estreito a legenda e as ferramentas ocupam a largura das pernas: o corpo fica acima
      const bottom = footEl && w < 520 ? h - footEl.offsetTop + 8 : 12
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
    // último enquadramento pedido: mudança de HUD/legenda que não o altera não mexe na câmera
    let lastFrame = null
    const sameFrame = (a, b) => !!a && Math.abs(a.r - b.r) < 1e-3 && Math.abs(a.ty - b.ty) < 1e-3
    // anima até o enquadramento (raio horizontal, não x/z, para não brigar com a auto-rotação)
    const animateFrame = (f, duration) => {
      lastFrame = f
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
      lastFrame = f
      controls.target.y = f.ty
      setCamRadius(f.r)
      camera.position.y = f.y
      controls.maxDistance = Math.max(5, f.r * 1.4)
    }
    const card = el.parentElement
    let size = ''
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight
      if (!w || !h) return
      const sized = size !== `${w}x${h}`
      size = `${w}x${h}`
      renderer.setSize(w, h)
      composer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      // limites do card do músculo: abaixo do HUD e acima da legenda/ferramentas
      card.style.setProperty('--hud-b', `${hudEl ? hudEl.offsetTop + hudEl.offsetHeight + 8 : 60}px`)
      card.style.setProperty('--foot-h', `${footEl ? h - footEl.offsetTop + 8 : 60}px`)
      const f = frameFor()
      // só o HUD/legenda mudou e o enquadramento é o mesmo: preserva zoom e giro do usuário
      if (!sized && sameFrame(lastFrame, f)) return
      if (anim.turn) for (const t of gsap.getTweensOf(anim.turn)) t.progress(1) // giro usa o raio antigo
      // no meio da troca, ou se só o HUD/legenda mudou (card do mesmo tamanho): desliza até o destino
      if ((anim.cam && gsap.isTweening(anim.cam)) || !sized) animateFrame(f, dur(0.6))
      else applyFrame(f)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    if (hudEl) ro.observe(hudEl) // HUD muda de altura ao quebrar linha ou trocar o rótulo do modo
    if (footEl) ro.observe(footEl) // a legenda troca no mapa de calor; as ferramentas chegam com o modelo
    resize()

    // hover (tooltip) e clique/toque sem arrastar (card fixo) sobre os músculos
    const picking = createPicking({ dom: renderer.domElement, camera, body, onHover: setHover, onSelect: setSel })

    // entrada
    if (!stillRef.current) {
      proc.root.scale.setScalar(0.001)
      gsap.to(proc.root.scale, { x: 1, y: 1, z: 1, duration: 1.4, ease: 'expo.out', delay: 0.15 })
    }

    // troca o procedural pelo modelo anatômico quando o .glb chegar
    const ac = new AbortController()
    let lastPct = -1
    let posterDue = 0 // instante em que o quadro de reserva (poster) é capturado
    loadAnatomy({
      signal: ac.signal,
      ...(url ? { url } : {}),
      onProgress: (p) => {
        const pct = Math.floor(p * 100)
        if (pct !== lastPct) { lastPct = pct; setLoad({ state: 'loading', pct }) }
      },
    }).then((a) => {
      if (ac.signal.aborted) { disposeAnatomy(a.root); return }
      anat = a
      const top = a.setSex(sexRef.current) // antes das camadas: as mamas entram nas listas
      Object.assign(body, {
        root: a.root, groups: a.groups, pickables: a.pickables, meshes: a.meshes, tone: 'anatomy',
        fleshGroups: a.fleshGroups, fleshMats: a.fleshMats, fleshRoot: a.fleshRoot,
      })
      picking.reset()
      picking.setLayers(layersRef.current)
      hlKey = null // destaque passa a apontar para as malhas do modelo anatômico
      applyAll(body, statusRef.current, 0)
      scene.add(a.root)
      if (ink) a.root.traverse((o) => setInk(o.material, true)) // chegou depois do applyTheme
      // a varredura parte do topo do corpo masculino (o mais alto): cobre os dois sexos
      modes = createModeSwitch({ renderer, scene, bloom, lighting, anatomy: a, span: a.top + HEAD, onChange: setMode })
      // preferência salva: entra no Anatômico depois da animação de entrada, se o usuário
      // não tiver escolhido outra coisa nesse meio-tempo
      anim.restore = gsap.delayedCall(dur(0.9), () => {
        if (!ac.signal.aborted && modeRef.current === 'anatomy') modes.set('anatomy', !stillRef.current)
      })
      animMats = [...proc.allMats, ...a.mats]
      // procedural some, anatômico cresce no lugar
      killTweens(proc.allMats)
      for (const m of proc.allMats) gsap.to(m.uniforms.uIntensity, { value: 0, duration: 0.5 })
      gsap.delayedCall(0.55, () => {
        if (ac.signal.aborted) return
        scene.remove(proc.root)
        disposeTree(proc.root)
        animMats = [...a.mats]
      })
      if (!stillRef.current) {
        a.root.scale.setScalar(0.001)
        gsap.to(a.root.scale, { x: 1, y: 1, z: 1, duration: 1.2, ease: 'expo.out', delay: 0.2 })
      }
      // reenquadra para a altura do modelo anatômico
      span = top + HEAD
      animateFrame(frameFor(), dur(1))
      setLoad({ state: 'ready', pct: 100 })
      posterDue = performance.now() + 2500 // depois da entrada e da troca de modo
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
    // grupo destacado de fora (highlight): contornado quando não há hover nem seleção
    let hlKey = null, hlTwin = false, hlList = []
    const highlightTargets = (twin) => {
      const key = highlightRef.current
      if (key !== hlKey || twin !== hlTwin) {
        hlKey = key
        hlTwin = twin
        hlList = key ? body.pickables.filter((m) => m.userData.muscle === key && m.visible).map((m) => (twin && m.userData.twin ? m.userData.twin : m)) : []
      }
      return hlList
    }
    const tick = () => {
      // reduced motion: tempo parado (sem varredura, pulso nem partículas girando); a câmera segue o usuário
      const t = stillRef.current ? 0 : (performance.now() - t0) / 1000
      const scanY = ((t * 0.28) % 1) * 1.95
      for (const m of animMats) { m.uniforms.uTime.value = t; m.uniforms.uScanY.value = scanY }
      if (body.fleshRoot?.visible) paintFlesh(body.fleshMats, t)
      const twin = modes?.mode === 'anatomy'
      const marked = picking.targets(twin)
      outline.selectedObjects = marked.length ? marked : highlightTargets(twin)
      // no celular o contorno sai como o bloom (custa 2 renders da cena); o realce do shader fica
      outline.enabled = !narrow.matches && outline.selectedObjects.length > 0
      particles.rotation.y = t * 0.03
      controls.update()
      composer.render()
      if (posterDue && performance.now() > posterDue) {
        posterDue = 0
        // lido logo após o render, antes do quadro ser apresentado (não precisa de preserveDrawingBuffer)
        try { posterRef.current = renderer.domElement.toDataURL('image/webp', 0.7) } catch { /* canvas indisponível */ }
      }
      raf = requestAnimationFrame(tick)
    }
    const syncLoop = () => {
      const run = onScreen && !document.hidden && !contextLost
      if (run && !raf) raf = requestAnimationFrame(tick)
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0 }
    }
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; syncLoop() })
    io.observe(el)
    document.addEventListener('visibilitychange', syncLoop)
    syncLoop()

    api.current = {
      controls, body, anim,
      setTheme: applyTheme,
      setMode: (to) => modes?.set(to, !stillRef.current),
      select: picking.select,
      setLayers: (l) => { picking.setLayers(l); hlKey = null },
      setPaint: (p) => { body.paint = p; applyAll(body, statusRef.current, 0.6) },
      // corpo feminino/masculino sem recarregar o .glb: deforma, refaz as camadas e reenquadra
      setSex: (s) => {
        if (!anat) return
        span = anat.setSex(s) + HEAD
        picking.setLayers(layersRef.current)
        hlKey = null // a lista do destaque é refeita (as mamas entram/saem dos pickables)
        animateFrame(frameFor(), dur(0.8))
      },
    }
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
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost)
      narrow.removeEventListener('change', syncBloom)
      picking.dispose()
      anim.restore?.kill()
      gsap.killTweensOf([controls.target, camera.position, proc.root.scale, body.root.scale, anim.cam, anim.turn].filter(Boolean))
      scene.traverse((o) => {
        if (o.material?.uniforms) killTweens([o.material])
        o.geometry?.disposeBoundsTree?.()
      })
      killTweens(proc.allMats)
      if (body.fleshMats) gsap.killTweensOf(body.fleshMats.flatMap((m) => [m.userData, m.userData.heat]))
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
  }, [gen])

  // recria a cena do zero (novo contexto WebGL) depois de uma perda de contexto
  const rebuild = () => {
    setLost(null)
    setLoad({ state: 'loading', pct: 0 })
    setMode('xray')
    setHover(null)
    setSel(null)
    setPaint('state') // a cena nova nasce em Estado e de frente: o HUD acompanha
    setView('front')
    setGen((g) => g + 1)
  }

  // tema da página mudou: a superfície float acompanha (no cartão o applyTheme não faz nada)
  useEffect(() => { api.current?.setTheme(theme) }, [theme])

  // float: controles extras aparecem ao passar o mouse (ou com foco do teclado) e somem ao sair.
  // Escondidos só por opacidade + pointer-events: continuam no Tab (visibility: hidden os tiraria).
  // Em telas sem hover (toque) o CSS os mantém visíveis.
  const showDock = (on) => {
    if (!float || !dockRef.current || window.matchMedia('(hover: none)').matches) return
    gsap.set(dockRef.current, { pointerEvents: on ? 'auto' : 'none' })
    gsap.to(dockRef.current, { opacity: on ? 1 : 0, y: on ? 0 : 8, duration: still ? 0 : 0.35, ease: 'power2.out', overwrite: true })
  }
  // mouse saiu: esconde, a menos que o foco do TECLADO esteja dentro do corpo (Tab).
  // Foco deixado por um clique (ex.: botão "Costas") não segura o dock: ele não fica :focus-visible.
  const dockLeave = (e) => {
    const a = document.activeElement
    if (!(e.currentTarget.contains(a) && a.matches(':focus-visible'))) showDock(false)
  }
  // foco saiu do corpo (e o mouse não está em cima): esconde de novo
  const dockBlur = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget) && !e.currentTarget.matches(':hover')) showDock(false)
  }

  // avisa quem está fora (ex.: lista do estado muscular) qual grupo está sob o ponteiro
  const hoverKey = hover?.key ?? null
  useEffect(() => { onHoverGroupRef.current?.(hoverKey) }, [hoverKey])

  // reduced motion ligado depois de montar: para o giro automático
  useEffect(() => {
    if (api.current && still) api.current.controls.autoRotate = false
  }, [still])

  // troca o corpo quando o sexo do perfil muda
  useEffect(() => {
    if (sexRef.current === sex) return
    sexRef.current = sex
    api.current?.setSex(sex)
  }, [sex])

  // aplica estados musculares
  useEffect(() => {
    statusRef.current = status // o modelo anatômico chega depois e lê o estado mais recente
    if (api.current) applyAll(api.current.body, status)
  }, [status])

  const changeMode = (to) => {
    if (!api.current || load.state !== 'ready') return
    modeRef.current = to
    if (persistMode) {
      try { localStorage.setItem(MODE_KEY, to) } catch { /* modo privado: só não lembra */ }
    }
    api.current.setMode(to)
  }

  const changePaint = (p) => {
    setPaint(p)
    api.current?.setPaint(p)
  }
  const toggleLayer = (k) => {
    const next = { ...layers, [k]: !layers[k] }
    if (!next.sup && !next.deep) return // sem músculos não sobra nada para tocar
    layersRef.current = next
    setLayers(next)
    api.current?.setLayers(next)
  }
  const closeSel = () => api.current?.select(null)

  // Esc fecha o card do músculo
  useEffect(() => {
    if (!sel) return
    const onKey = (e) => { if (e.key === 'Escape') api.current?.select(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sel])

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
      a: toAng, duration: still ? 0 : 1.1, ease: 'power3.inOut',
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
  const anatomyOn = mode === 'anatomy' && load.state === 'ready'
  const hudTag = (
    <span className="hud-tag">
      {anatomyOn ? 'ANATÔMICO' : 'SCAN · RAIO-X'}
      {load.state === 'loading' && <em> · anatomia {load.pct}%</em>}
      {load.state === 'error' && <em title="Não foi possível carregar o modelo anatômico"> · modo simplificado</em>}
    </span>
  )
  const modeSeg = load.state !== 'error' && (
    <div className="seg mode-seg" title={load.state === 'ready' ? '' : 'Disponível quando o modelo carregar'}>
      {[['xray', 'Raio-X'], ['anatomy', 'Anatômico']].map(([k, l]) => (
        <button key={k} className={mode === k ? 'on' : ''} disabled={load.state !== 'ready'} onClick={() => changeMode(k)}>{l}</button>
      ))}
    </div>
  )
  const viewSeg = (
    <div className="seg">
      {[['front', 'Frente'], ['back', 'Costas'], ['side', 'Lado']].map(([k, l]) => (
        <button key={k} className={view === k ? 'on' : ''} onClick={() => turn(k)}>{l}</button>
      ))}
      <button className={view === 'spin' ? 'on' : ''} onClick={spin} title="Girar">⟲</button>
    </div>
  )
  // "pronto" segue o material: natural do músculo no Anatômico; no raio-x, o azul (mais escuro na tinta)
  const freshDot = anatomyOn ? FLESH_DOT : float && theme === 'light' ? INK_FRESH : COLORS.fresh
  const legend = paint === 'volume' ? (
    <div className="body3d-legend heat">
      <span>Séries nesta semana · faixa 10–20</span>
      <i className="heat-bar" style={{ background: HEAT_CSS }} />
      <span className="heat-scale">
        {[0, 10, 20, 30].map((n) => <em key={n} style={{ left: heatPos(n) }}>{n === 30 ? '30+' : n}</em>)}
      </span>
    </div>
  ) : (
    <div className="body3d-legend">
      <span><i style={{ background: COLORS.recovering }} />Recuperando — descanse</span>
      <span><i style={{ background: COLORS.week }} />Treinado nesta semana</span>
      <span><i style={{ background: freshDot }} />Pronto para treinar</span>
    </div>
  )
  const tools = (
    <div className="body3d-tools">
      <div className="seg small" role="group" aria-label="Colorir por">
        {[['state', 'Estado'], ['volume', 'Volume']].map(([k, l]) => (
          <button key={k} className={paint === k ? 'on' : ''} onClick={() => changePaint(k)}>{l}</button>
        ))}
      </div>
      {load.state === 'ready' && (
        <div className="layer-chips" role="group" aria-label="Camadas">
          {LAYERS.map(([k, l, t]) => (
            <button key={k} className={layers[k] ? 'on' : ''} aria-pressed={layers[k]} title={t} onClick={() => toggleLayer(k)}>{l}</button>
          ))}
        </div>
      )}
    </div>
  )
  return (
    <div
      className={'body3d ' + (float ? 'body3d-float ' : '') + className}
      style={{ height }}
      onPointerEnter={float ? () => showDock(true) : undefined}
      onPointerLeave={float ? dockLeave : undefined}
      onFocusCapture={float ? () => showDock(true) : undefined}
      onBlurCapture={float ? dockBlur : undefined}
    >
      <div ref={wrap} className="body3d-canvas" />
      {lost && (
        <div className="body3d-lost" role="status" style={lost.poster ? { backgroundImage: `url(${lost.poster})` } : undefined}>
          <div>
            <b>{lost.kind === 'nogl' ? 'Corpo 3D indisponível' : 'O corpo 3D foi pausado'}</b>
            <span>{lost.kind === 'nogl' ? 'Este navegador não liberou WebGL. O resto do app funciona normalmente.' : 'O navegador liberou a placa de vídeo. Seus dados continuam aqui.'}</span>
            {lost.kind === 'lost' && <button className="btn ghost sm" onClick={rebuild}>Recarregar o corpo 3D</button>}
          </div>
        </div>
      )}
      {float ? (
        <>
          {/* controles extras: no hover (ou sempre, em telas de toque) */}
          <div className="body3d-dock" ref={dockRef}>
            {hudTag}
            {viewSeg}
            {tools}
          </div>
          <div className="body3d-foot">
            {load.state === 'loading' && <span className="b3d-load">anatomia {load.pct}%</span>}
            {legend}
            {modeSeg}
          </div>
        </>
      ) : (
        <>
          <div className="body3d-hud">
            <div className="hud-left">
              {hudTag}
              {modeSeg}
            </div>
            {viewSeg}
          </div>
          <div className="body3d-foot">
            {legend}
            {tools}
          </div>
        </>
      )}
      {sel && <MuscleCard info={sel} st={status[sel.key]} exercises={exercises[sel.key]} onClose={closeSel} onPlan={onPlan} />}
      {hover && hover.id !== sel?.id && (
        <div className="body3d-tip" ref={tipRef} style={tipPos(hover)}>
          <b>{hover.part || group?.label}</b>
          {hover.part && <span className="dim">{group ? group.label : 'Fora dos grupos de treino'}{side && ` · ${side}`}</span>}
          <StatusLines group={group} st={st} />
          {st?.src && st.level === 'recovering' && <span className="dim">{st.src}</span>}
          {!sel && <span className="dim tip-hint">Clique para ver detalhes</span>}
        </div>
      )}
    </div>
  )
}
