import * as THREE from 'three'

/*
 * Hover e seleção de músculos no corpo 3D: raycast (BVH no modelo anatômico), realce no shader
 * do raio-x e no gêmeo realista, e "clique sem arrastar" (arrastar continua girando a câmera).
 * `body` é o objeto mutável do Body3D: troca de procedural para anatômico sem recriar o picking.
 */
const TAP_PX = 6 // movimento máximo para contar como clique/toque
const TAP_MS = 500

export function createPicking({ dom, camera, body, onHover, onSelect }) {
  const ray = new THREE.Raycaster()
  ray.firstHitOnly = true
  const ndc = new THREE.Vector2()
  let hovered = null
  let selected = null
  let marked = []
  let picks = body.pickables // o raycast ignora `visible`: a lista já vem filtrada pelas camadas
  let down = null
  const out = []

  const mark = (m, v) => {
    m.material.uniforms.uHover.value = v
    if (m.userData.twin) m.userData.twin.material.userData.hover = v // gêmeo do modo Anatômico
  }
  const refresh = () => {
    for (const m of marked) mark(m, 0)
    marked = [...new Set([hovered, selected].filter(Boolean))]
    for (const m of marked) mark(m, 1)
  }
  const info = (m) => ({ key: m.userData.muscle, part: m.userData.part, side: m.userData.side, id: m.id })
  const pick = (e) => {
    const r = dom.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    return { mesh: ray.intersectObjects(picks, false)[0]?.object || null, r }
  }
  const select = (m) => {
    selected = m
    refresh()
    onSelect(m ? info(m) : null)
  }

  const onMove = (e) => {
    if (e.pointerType === 'touch') return // no toque não há hover: tocar seleciona
    const { mesh, r } = pick(e)
    if (mesh !== hovered) { hovered = mesh; refresh() }
    onHover(mesh ? { ...info(mesh), x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height } : null)
  }
  const onLeave = () => {
    if (hovered) { hovered = null; refresh() }
    onHover(null)
  }
  // um segundo dedo (pinça) cancela o toque em andamento
  const onDown = (e) => {
    down = !down && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() } : { id: -1 }
  }
  const onUp = (e) => {
    const d = down
    down = null
    if (!d || d.id !== e.pointerId) return
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_PX || performance.now() - d.t > TAP_MS) return
    select(pick(e).mesh)
  }
  const onCancel = () => { down = null }

  dom.addEventListener('pointermove', onMove)
  dom.addEventListener('pointerleave', onLeave)
  dom.addEventListener('pointerdown', onDown)
  dom.addEventListener('pointerup', onUp)
  dom.addEventListener('pointercancel', onCancel)

  return {
    select,
    /** Corpo trocado (procedural → anatômico): limpa hover/seleção do corpo antigo. */
    reset() {
      hovered = null
      selected = null
      refresh()
      picks = body.pickables
      onHover(null)
      onSelect(null)
    },
    /** Camadas visíveis ({ sup, deep, tendon }) no raio-x e no gêmeo; tira do raycast o que sumiu. */
    setLayers(layers) {
      if (!body.meshes) return
      for (const m of body.meshes) {
        const on = layers[m.userData.layer] !== false
        m.visible = on
        if (m.userData.twin) m.userData.twin.visible = on
      }
      picks = body.pickables.filter((m) => m.visible)
      if (hovered && !hovered.visible) { hovered = null; onHover(null) }
      if (selected && !selected.visible) select(null)
      else refresh()
    },
    /** Meshes a contornar (hover + seleção); no modo Anatômico, os gêmeos realistas. */
    targets(useTwin) {
      out.length = 0
      for (const m of marked) out.push(useTwin && m.userData.twin ? m.userData.twin : m)
      return out
    },
    dispose() {
      dom.removeEventListener('pointermove', onMove)
      dom.removeEventListener('pointerleave', onLeave)
      dom.removeEventListener('pointerdown', onDown)
      dom.removeEventListener('pointerup', onUp)
      dom.removeEventListener('pointercancel', onCancel)
    },
  }
}
