// Cena 3D da tela de carregamento: personagem acende o joint e solta a fumaça que "escreve" o letreiro.
// Port de "Stoned Gym – Loading.html". Carregado com import() pelo Loader (Three.js fora do chunk principal).
import * as THREE from 'three'
import gsap from 'gsap'

/* ------------------------------------------------------------------ *
 *  CONFIG – ajuste fino da animação
 * ------------------------------------------------------------------ */
const CFG = {
  smokeDuration: 4.4,      // segundos entre soltar a fumaça e ela sumir por completo
  smokeColor: 0x93a1ae,
  puffs: 150,
  colors: { blazer: 0x1f3a14, lapel: 0x2f5a1f, knit: 0x14181d, skin: 0xd8a371, hair: 0x2a1c15, gold: 0xc9a24a },
}

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const UP = V(0, 1, 0)
const easeOut3 = (u) => 1 - Math.pow(1 - u, 3)

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/**
 * Monta a cena e a timeline (pausada) e só resolve depois de compilar os shaders, subir as texturas e
 * desenhar o primeiro quadro — assim o play() começa sem engasgo. Rejeita se o WebGL não estiver disponível.
 * @param {{ root: HTMLElement, canvas: HTMLCanvasElement, wordmark: SVGSVGElement, shine: SVGRectElement, onComplete: () => void }} els
 * @returns {Promise<{ tl: gsap.core.Timeline, dispose: () => void }>}
 */
export async function createLoaderScene(els) {
  let renderer = null, api = null
  try {
    renderer = new THREE.WebGLRenderer({ canvas: els.canvas, alpha: true, antialias: true })
    api = buildScene(renderer, els)
    await api.warmUp()
    return { tl: api.tl, dispose: api.dispose }
  } catch (err) {
    // falhou depois de criar o contexto: libera antes de o Loader cair no fallback
    if (api) api.dispose()
    else { renderer?.dispose(); renderer?.forceContextLoss() }
    throw err
  }
}

function buildScene(renderer, { root, wordmark, shine, onComplete }) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
  camera.position.set(0, 0, 20)

  scene.add(new THREE.HemisphereLight(0xffffff, 0xaab6c2, 1.25))
  const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(5, 7, 9); scene.add(key)
  const rim = new THREE.DirectionalLight(0xc6f07a, 0.9); rim.position.set(-7, 3, -5); scene.add(rim)

  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.02, ...o })
  const add = (parent, geo, material, pos, scale) => {
    const m = new THREE.Mesh(geo, material)
    if (pos) m.position.copy(pos)
    if (scale) m.scale.copy(scale)
    parent.add(m); return m
  }
  const sphere = (r, w = 32, h = 24) => new THREE.SphereGeometry(r, w, h)
  const pd = V()                          // rascunho do place(): roda todo quadro, sem alocar
  function place(mesh, a, b) {            // estica um cilindro de altura 1 entre dois pontos
    const d = pd.copy(b).sub(a), len = d.length()
    mesh.position.copy(a).addScaledVector(d, 0.5)
    mesh.scale.set(1, len, 1)
    mesh.quaternion.setFromUnitVectors(UP, d.normalize())
  }

  /* ---------------- personagem ---------------- */
  const C = CFG.colors
  const M = { blazer: mat(C.blazer, { roughness: 0.8 }), lapel: mat(C.lapel, { roughness: 0.75 }), knit: mat(C.knit, { roughness: 0.9 }),
    skin: mat(C.skin, { roughness: 0.55 }), hair: mat(C.hair, { roughness: 0.45 }), gold: mat(C.gold, { roughness: 0.3, metalness: 0.8 }),
    white: mat(0xf2efe6) }

  const char = new THREE.Group(); scene.add(char)
  const body = new THREE.Group(); char.add(body)

  add(body, sphere(1, 40, 32), M.blazer, V(0, 0.95, 0), V(1.18, 1.3, 0.74))            // tronco
  add(body, sphere(1), M.knit, V(0, 1.74, 0.5), V(0.4, 0.6, 0.3))                      // gola alta aparecendo
  for (const s of [-1, 1]) {                                                           // lapelas
    const l = add(body, new THREE.BoxGeometry(0.17, 0.98, 0.05), M.lapel, V(s * 0.36, 1.5, 0.67))
    l.rotation.set(-0.3, 0, -s * 0.42)
  }
  const sq = add(body, new THREE.BoxGeometry(0.22, 0.09, 0.04), M.white, V(0.66, 1.5, 0.6)); sq.rotation.set(-0.2, 0.5, 0.1)
  add(body, new THREE.CylinderGeometry(0.34, 0.4, 0.62, 24), M.knit, V(0, 2.2, 0))
  const collar = add(body, new THREE.TorusGeometry(0.35, 0.1, 12, 28), M.knit, V(0, 2.44, 0)); collar.rotation.x = Math.PI / 2

  const head = new THREE.Group(); head.position.set(0, 2.45, 0); char.add(head)
  const HC = V(0, 0.68, 0.05)
  const h = (x, y, z) => HC.clone().add(V(x, y, z))
  add(head, sphere(0.78, 40, 32), M.skin, HC, V(1, 1.1, 0.98))
  for (const s of [-1, 1]) add(head, sphere(0.14), M.skin, h(s * 0.78, -0.02, -0.02), V(0.6, 1, 0.9))
  add(head, sphere(0.11), M.skin, h(0, -0.07, 0.8), V(0.9, 1, 1))
  const cap = add(head, new THREE.SphereGeometry(0.83, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.52), M.hair, h(0, 0.1, -0.08), V(1.03, 1.14, 1.04))
  cap.rotation.x = -0.62
  add(head, sphere(0.7), M.hair, h(0, -0.02, -0.34), V(1.06, 0.95, 0.7))
  add(head, sphere(0.4), M.hair, h(0.08, 0.78, 0.3), V(1.25, 0.5, 1.05))               // topete
  const lens = mat(0x1a2a14, { roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.9 })
  for (const s of [-1, 1]) {                                                            // óculos redondos
    const g = new THREE.Group(); g.position.copy(h(s * 0.3, 0.13, 0.71)); g.rotation.y = s * 0.3; head.add(g)
    add(g, new THREE.TorusGeometry(0.2, 0.024, 10, 36), M.gold)
    add(g, new THREE.CircleGeometry(0.19, 28), lens)
    place(add(head, new THREE.CylinderGeometry(0.016, 0.016, 1, 6), M.gold), h(s * 0.5, 0.14, 0.64), h(s * 0.79, 0.1, 0.02))
    const m = add(head, sphere(1, 16, 12), M.hair, h(s * 0.15, -0.27, 0.74), V(0.2, 0.07, 0.08)); m.rotation.z = -s * 0.28 // bigode
  }
  const bridge = add(head, new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6), M.gold, h(0, 0.16, 0.77)); bridge.rotation.z = Math.PI / 2
  const mouth = add(head, sphere(0.075, 16, 12), mat(0x2a0f0c), h(0, -0.42, 0.68), V(0.001, 0.001, 0.001))
  const mouthMarker = new THREE.Object3D(); mouthMarker.position.copy(h(0, -0.42, 0.72)); head.add(mouthMarker)

  // braços com IK simples de 2 ossos: só a posição da mão é animada
  function makeArm(side) {
    const a = { S: V(side * 1.05, 1.72, 0.05), pole: V(side * 0.75, -1, -0.25), target: V(side, 0.2, 0.6), l1: 0.95, l2: 0.95 }
    add(char, sphere(0.33), M.blazer, a.S)
    a.upper = add(char, new THREE.CylinderGeometry(0.25, 0.25, 1, 18), M.blazer)
    a.fore = add(char, new THREE.CylinderGeometry(0.22, 0.2, 1, 18), M.blazer)
    a.elbow = add(char, sphere(0.25), M.blazer)
    a.cuff = add(char, new THREE.CylinderGeometry(0.2, 0.2, 1, 18), M.white)
    a.hand = add(char, sphere(0.19), M.skin, null, V(1, 1.08, 0.92))
    return a
  }
  // vetores de rascunho reaproveitados a cada quadro (mesmas contas de antes, sem lixo para o GC)
  const tmp = V(), tmp2 = V(), aH = V(), aE = V(), aFd = V(), aWr = V(), aC0 = V(), aC1 = V()
  function solveArm(a) {
    const d = tmp.copy(a.target).sub(a.S); const dist = Math.min(d.length(), a.l1 + a.l2 - 0.02); d.normalize()
    const H = aH.copy(a.S).addScaledVector(d, dist)
    const k = (a.l1 * a.l1 - a.l2 * a.l2 + dist * dist) / (2 * dist)
    const hgt = Math.sqrt(Math.max(0, a.l1 * a.l1 - k * k))
    const perp = tmp2.copy(a.pole).addScaledVector(d, -a.pole.dot(d)).normalize()
    const E = aE.copy(a.S).addScaledVector(d, k).addScaledVector(perp, hgt)
    const fd = aFd.copy(H).sub(E).normalize()
    const wrist = aWr.copy(H).addScaledVector(fd, -0.2)
    place(a.upper, a.S, E); a.elbow.position.copy(E)
    place(a.fore, E, wrist); place(a.cuff, aC0.copy(wrist).addScaledVector(fd, -0.02), aC1.copy(wrist).addScaledVector(fd, 0.09))
    a.hand.position.copy(H)
  }
  const armJoint = makeArm(-1)   // braço que segura o joint (mais próximo da câmera)
  const armLighter = makeArm(1)  // braço do isqueiro

  // joint
  const JLEN = 0.7
  const joint = new THREE.Group(); char.add(joint)
  add(joint, new THREE.CylinderGeometry(0.05, 0.032, JLEN, 14), mat(0xece6d6, { roughness: 0.9 }), V(0, JLEN / 2, 0))
  const PAPER = new THREE.Color(0xd9d2bd), FIRE = new THREE.Color(0xff5a00)
  const ember = add(joint, sphere(0.053, 14, 10), new THREE.MeshStandardMaterial({ color: PAPER.clone(), emissive: 0xff5a00, emissiveIntensity: 0, roughness: 1 }), V(0, JLEN, 0))
  const J_REST = { p: V(-1.0, 0.15, 0.75), d: V(0.1, 1, 0.2).normalize() }
  const J_MOUTH = { p: V(), d: V(0.1, -0.17, 1).normalize() }
  const J_HOLD = { p: V(-0.5, 1.3, 1.1), d: V(0.4, 0.75, 0.5).normalize() }
  const HAND_OFF = V(-0.1, -0.14, 0.02)

  // isqueiro
  const lighter = new THREE.Group(); char.add(lighter)
  add(lighter, new THREE.BoxGeometry(0.2, 0.36, 0.12), mat(0x5a9a10, { roughness: 0.35, metalness: 0.3 }), V(0, -0.27, 0))
  add(lighter, new THREE.BoxGeometry(0.2, 0.09, 0.12), M.gold, V(0, -0.045, 0))
  const flame = new THREE.Group(); lighter.add(flame)
  add(flame, sphere(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff9a1f }), V(0, 0.14, 0), V(0.065, 0.15, 0.065))
  add(flame, sphere(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffec8a }), V(0, 0.1, 0.01), V(0.035, 0.085, 0.035))
  const flameLight = new THREE.PointLight(0xff9a3c, 0, 5, 1.6); flameLight.position.set(0, 0.2, 0.15); lighter.add(flameLight)
  const L_REST = V(1.0, 0.05, 0.7), L_ACTIVE = V()

  /* ---------------- fumaça (sprites): trajetória reta da boca até o centro da tela ---------------- */
  function puffTexture(seed) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')
    let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 16; i++) {
      const a = rnd() * 6.283, r = rnd() * 26, px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r, rad = 20 + rnd() * 18
      const g = x.createRadialGradient(px, py, 0, px, py, rad)
      g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)')
      x.fillStyle = g; x.fillRect(0, 0, 128, 128)
    }
    return new THREE.CanvasTexture(c)
  }
  const puffTex = [puffTexture(11), puffTexture(47), puffTexture(93)]
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const puffs = []
  for (let i = 0; i < CFG.puffs; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex[i % 3], color: CFG.smokeColor, transparent: true, opacity: 0, depthTest: false, depthWrite: false }))
    sp.renderOrder = 10; scene.add(sp)
    const lead = i < 6
    const b = lead ? 0 : Math.pow(rand(), 1.25) * 0.26
    puffs.push({ sp, b, life: Math.min(lead ? 0.66 : 0.5 + rand() * 0.24, 1 - b - 0.02), Lf: lead ? 1 - i * 0.03 : 0.42 + 0.58 * Math.pow(rand(), 0.6),
      off: (rand() - 0.5) * 2, size: 0.17 + rand() * 0.2, rot: rand() * 6.283, rotv: (rand() - 0.5) * 2.4, alpha: 0.2 + rand() * 0.22, ph: rand() * 6.283 })
  }
  const smoke = { M: V(), dir: V(1, 0, 0), n: V(0, 1, 0), Lmax: 1, aL: 0, aR: 1 }
  const FRONT_LIFE = 0.62

  /* ---------------- estado animado pelo GSAP ---------------- */
  const P = { y: -4.4 }          // deslocamento vertical do personagem (entrada)
  const J = { m: 0, h: 0 }       // joint: 0 descanso -> 1 na boca ; h: boca -> mão abaixada
  const L = { k: 0 }             // isqueiro: descanso -> aceso junto à ponta
  const F = { on: 0 }            // chama
  const E = { glow: 0 }          // brasa
  const S = { t: 0 }             // progresso da fumaça 0..1

  let Ww = 1, Hw = 1, unit = 1; const home = V()
  const qRest = new THREE.Quaternion(), qMouth = new THREE.Quaternion(), qHold = new THREE.Quaternion(), qA = new THREE.Quaternion()
  qRest.setFromUnitVectors(UP, J_REST.d); qMouth.setFromUnitVectors(UP, J_MOUTH.d); qHold.setFromUnitVectors(UP, J_HOLD.d)

  function layout() {
    const w = root.clientWidth, hgt = root.clientHeight
    if (!w || !hgt) return
    renderer.setSize(w, hgt, false)
    camera.aspect = w / hgt; camera.updateProjectionMatrix()
    Hw = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); Ww = Hw * camera.aspect
    unit = 0.132 * Math.min(Hw, Ww * 1.15)
    char.scale.setScalar(unit)
    char.rotation.y = 0.5
    home.set(-Ww / 2 + 1.5 * unit, -Hw / 2 - 0.85 * unit, 0)
    // posição do isqueiro aceso: chama encostando na ponta do joint (cabeça em pose neutra)
    char.position.copy(home); char.updateMatrixWorld(true)
    const m = char.worldToLocal(mouthMarker.getWorldPosition(V()))
    L_ACTIVE.copy(m).addScaledVector(J_MOUTH.d, JLEN).add(V(0, -0.27, 0))
    measureWordmark()
  }

  // bordas do letreiro em px: só mudam com o tamanho da janela, então são medidas no layout()/resize
  // e não a cada quadro (antes: getBoundingClientRect + clientWidth em todo quadro até a fumaça sair)
  const wm = { left: 0, right: 0, W: 0 }
  function measureWordmark() {
    const r = wordmark.getBoundingClientRect()
    wm.left = r.left; wm.right = r.right; wm.W = root.clientWidth
  }

  const mw = V()
  function aimSmoke() {           // origem = boca ; direção = linha reta até o centro da tela
    const v = mouthMarker.getWorldPosition(mw).project(camera)
    smoke.M.set(v.x * Ww / 2, v.y * Hw / 2, 0)
    const Dc = smoke.M.length() || 1
    smoke.dir.copy(smoke.M).multiplyScalar(-1 / Dc); smoke.n.set(-smoke.dir.y, smoke.dir.x, 0)
    if (!wm.W) measureWordmark()  // layout() ainda não conseguiu medir (container sem tamanho)
    const W = wm.W || 1
    const dx = Math.max(smoke.dir.x, 0.05)
    const aLx = ((wm.left / W * 2 - 1) * Ww / 2 - smoke.M.x) / dx, aRx = ((wm.right / W * 2 - 1) * Ww / 2 - smoke.M.x) / dx
    smoke.Lmax = Math.min(aRx / 0.8, 2.3 * Dc)
    smoke.aR = Math.min(aRx, 0.85 * smoke.Lmax)
    smoke.aL = THREE.MathUtils.clamp(aLx, 0.15 * Dc, 0.75 * Dc)
  }

  let lastMask = ''
  function updateSmoke(t) {
    for (const p of puffs) {
      const u = (t - p.b) / p.life, m = p.sp.material
      if (u <= 0 || u >= 1) { m.opacity = 0; p.sp.visible = false; continue }
      p.sp.visible = true
      const e = easeOut3(u)
      const along = smoke.Lmax * p.Lf * e
      const perp = p.off * 0.15 * Hw * (0.5 + 0.5 * p.Lf) * Math.pow(e, 1.15) + Math.sin(u * 5 + p.ph) * 0.025 * Hw * e
      p.sp.position.copy(smoke.M).addScaledVector(smoke.dir, along).addScaledVector(smoke.n, perp)
      const sz = Hw * (0.035 + p.size * Math.pow(e, 0.8) + 0.08 * u)
      p.sp.scale.set(sz, sz, 1)
      m.rotation = p.rot + p.rotv * u
      m.opacity = p.alpha * Math.min(1, u / 0.07) * Math.pow(1 - u, 1.35)
    }
    // letreiro surge logo atrás da frente da fumaça
    let r = 0
    if (t > 0) {
      const front = smoke.Lmax * easeOut3(Math.min(1, t / FRONT_LIFE))
      r = (front - 0.12 * smoke.Lmax - smoke.aL) / (smoke.aR - smoke.aL)
      if (t >= 1) r = 1
    }
    r = Math.max(0, Math.min(1, r)) || 0
    const b = r * 122 - 0.5, a = b - 22
    const g = `linear-gradient(90deg, #000 ${a.toFixed(2)}%, transparent ${b.toFixed(2)}%)`
    // só escreve quando a máscara muda: antes da fumaça e depois do letreiro completo ela fica parada,
    // e reescrever o estilo invalida e repinta o SVG mascarado à toa
    if (g !== lastMask) { lastMask = g; wordmark.style.webkitMaskImage = g; wordmark.style.maskImage = g }
  }

  const jp = V(), jd = V(), lOff = V(0.07, -0.32, -0.02)
  function frame(time) {
    char.position.set(home.x, home.y + (P.y + Math.sin(time * 1.7) * 0.012) * unit, 0)
    char.updateMatrixWorld(true)
    // joint: descanso -> boca -> mão abaixada
    J_MOUTH.p.copy(char.worldToLocal(mouthMarker.getWorldPosition(jp)))
    joint.position.lerpVectors(J_REST.p, J_MOUTH.p, J.m).lerp(J_HOLD.p, J.h)
    qA.slerpQuaternions(qRest, qMouth, J.m).slerp(qHold, J.h); joint.quaternion.copy(qA)
    jd.set(0, 1, 0).applyQuaternion(qA)
    armJoint.target.copy(joint.position).addScaledVector(jd, 0.2).add(HAND_OFF)
    lighter.position.lerpVectors(L_REST, L_ACTIVE, L.k)
    armLighter.target.copy(lighter.position).add(lOff)
    solveArm(armJoint); solveArm(armLighter)
    // chama e brasa
    const fl = F.on * (0.88 + 0.12 * Math.sin(time * 38) + 0.06 * Math.sin(time * 61))
    flame.scale.set(Math.max(fl, 0.0001), Math.max(fl * (1 + 0.12 * Math.sin(time * 27)), 0.0001), Math.max(fl, 0.0001))
    flameLight.intensity = F.on * 6
    ember.material.emissiveIntensity = E.glow * (0.85 + 0.15 * Math.sin(time * 17))
    ember.material.color.lerpColors(PAPER, FIRE, Math.min(1, E.glow))
    if (S.t <= 0.0005) aimSmoke()
    updateSmoke(S.t)
    renderer.render(scene, camera)
  }

  /* ---------------- timeline ---------------- */
  const tl = gsap.timeline({ paused: true, onComplete })
  const T_EXHALE = 3.45
  tl
    // 1. surgimento rápido no canto inferior esquerdo
    .to(P, { y: 0, duration: 0.6, ease: 'back.out(1.5)' }, 0)
    .fromTo(char.rotation, { z: -0.14 }, { z: 0, duration: 0.75, ease: 'power2.out' }, 0)
    // 2. leva o joint à boca e acende
    .to(J, { m: 1, duration: 0.55, ease: 'power2.inOut' }, 0.5)
    .to(L, { k: 1, duration: 0.5, ease: 'power2.out' }, 0.75)
    .to(head.rotation, { x: 0.1, duration: 0.4, ease: 'sine.inOut' }, 0.8)
    .to(F, { on: 1, duration: 0.1 }, 1.25)
    .to(E, { glow: 1, duration: 0.5, ease: 'power1.in' }, 1.45)
    .to(F, { on: 0, duration: 0.08 }, 2.0)
    .to(L, { k: 0, duration: 0.45, ease: 'power2.in' }, 2.05)
    // 3. traga
    .to(body.scale, { x: 1.05, y: 1.06, z: 1.1, duration: 0.9, ease: 'sine.inOut' }, 2.05)
    .to(head.rotation, { x: -0.08, duration: 0.9, ease: 'sine.inOut' }, 2.05)
    .to(E, { glow: 2.8, duration: 0.6, ease: 'sine.in' }, 2.1)
    .to(E, { glow: 0.9, duration: 0.4 }, 2.75)
    // 4. abaixa a mão, vira o rosto para o centro
    .to(J, { h: 1, duration: 0.5, ease: 'power2.inOut' }, 2.95)
    .to(head.rotation, { x: -0.2, y: 0.3, duration: 0.4, ease: 'power2.out' }, 3.0)
    // 5. solta a fumaça; o letreiro aparece no rastro
    .to(mouth.scale, { x: 1.25, y: 1, z: 0.6, duration: 0.14 }, T_EXHALE - 0.06)
    .to(body.scale, { x: 1, y: 1, z: 1, duration: 1.2, ease: 'power2.out' }, T_EXHALE)
    .to(S, { t: 1, duration: CFG.smokeDuration, ease: 'none' }, T_EXHALE)
    .to(mouth.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.2 }, T_EXHALE + 1.25)
    .to(head.rotation, { x: 0, y: 0.12, duration: 0.9, ease: 'sine.inOut' }, T_EXHALE + 1.5)
    // 6. brilho final no letreiro
    .fromTo(shine, { attr: { x: -140 } }, { attr: { x: 1120 }, duration: 1.1, ease: 'power2.inOut' }, T_EXHALE + CFG.smokeDuration - 0.5)

  layout()
  window.addEventListener('resize', layout)

  // Preparo antes do play: sem ele, o 1º render compilava todos os shaders (~175 ms, a entrada pulava)
  // e o shader do Sprite + as CanvasTextures só subiam quando a fumaça aparecia (~63 ms em T_EXHALE).
  async function warmUp() {
    for (const t of puffTex) renderer.initTexture(t)
    // compile() percorre TODOS os materiais (inclusive os sprites ainda sem uso); o Async espera o
    // KHR_parallel_shader_compile terminar fora da thread principal quando o navegador suporta
    await renderer.compileAsync(scene, camera)
    // Desenho de aquecimento com tudo visível (sprites com opacidade 0): cria VAOs/buffers e cobre a
    // compilação adiada na hora do draw (ANGLE/D3D). Logo em seguida, na mesma tarefa, o quadro real
    // (personagem fora da tela, sprites ocultos) sobrescreve o canvas — o aquecimento nunca aparece.
    for (const p of puffs) p.sp.visible = true
    renderer.render(scene, camera)
    frame(gsap.ticker.time)
    gsap.ticker.add(frame)
    // deixa o navegador apresentar esses quadros antes do play, para o custo deles não cair no 1º tick
    await nextFrame(); await nextFrame()
  }

  let disposed = false
  function dispose() {
    if (disposed) return
    disposed = true
    tl.kill()
    gsap.ticker.remove(frame)
    window.removeEventListener('resize', layout)
    // libera tudo da GPU (geometrias, materiais, texturas); a geometria dos Sprites é compartilhada pelo three e fica
    scene.traverse((o) => {
      if (o.geometry && !o.isSprite) o.geometry.dispose()
      if (o.material) o.material.dispose()
    })
    for (const t of puffTex) t.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }

  return { tl, warmUp, dispose }
}
