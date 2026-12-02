import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh'
import { xray, perpOf } from './xray'
import { buildEyes } from './eyes'
import { prepareFemale } from './female'

// BVH: raycast do hover em ~280 mil triângulos sem travar o ponteiro
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree
THREE.Mesh.prototype.raycast = acceleratedRaycast

// gerado por scripts/build-anatomy.mjs (npm run build:anatomy); relativo à página, funciona no artifact
export const MODEL_URL = 'models/anatomy.glb'

/** Baixa o .glb informando o progresso real (bytes recebidos ÷ Content-Length). */
async function download(url, { signal, onProgress }) {
  const res = await fetch(new URL(url, document.baseURI), { signal })
  if (!res.ok) throw new Error(`HTTP ${res.status} ao baixar o modelo`)
  const total = Number(res.headers.get('content-length')) || 0
  if (!res.body || !total) return res.arrayBuffer()
  const reader = res.body.getReader()
  const chunks = []
  let got = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    got += value.length
    onProgress?.(Math.min(1, got / total))
  }
  const out = new Uint8Array(got)
  let at = 0
  for (const c of chunks) { out.set(c, at); at += c.length }
  return out.buffer
}

// aparência base por camada (o estado muscular troca cor/intensidade por cima disso)
const LOOK = {
  sup: { power: 1.6, base: 0.06, intensity: 0.5, fiber: 0.25, k: 1 },
  deep: { power: 1.8, base: 0.03, intensity: 0.3, fiber: 0, k: 0.6 },
  neutral: { color: '#7fdcff', power: 2.2, base: 0.0, intensity: 0.26, fiber: 0.25 },
  tendon: { color: '#eaf6ff', power: 1.5, base: 0.05, intensity: 0.3, fiber: 0 },
}

// modo Anatômico: carne entre #a8423a e #c45a4a (variação por músculo), tendões em marfim
const FLESH = [new THREE.Color('#a8423a'), new THREE.Color('#c45a4a')]
const IVORY = new THREE.Color('#e8dcc4')

function fleshMaterial(i, tendon) {
  const base = tendon ? IVORY.clone() : FLESH[0].clone().lerp(FLESH[1], ((i * 0.618034) % 1))
  const mat = new THREE.MeshPhysicalMaterial({
    color: base,
    roughness: tendon ? 0.42 : 0.55,
    sheen: tendon ? 0.15 : 0.25,
    sheenRoughness: 0.6,
    sheenColor: tendon ? new THREE.Color('#fff6e6') : new THREE.Color('#e07a6a'),
    clearcoat: tendon ? 0.25 : 0.12,
    clearcoatRoughness: 0.4,
  })
  // estado (atualizado pelo Body3D a cada quadro): week/hot de 0 a 1, amount, hover;
  // heat/heatMix = cor e peso do mapa de calor por volume
  mat.userData = { base, week: 0, hot: 0, amount: 0, hover: 0, heat: new THREE.Color(), heatMix: 0 }
  return mat
}

/** Volume com sinal da malha no espaço do mundo (> 0 = triângulos com a face para fora). */
function signedVolume(mesh) {
  const pos = mesh.geometry.attributes.position
  const idx = mesh.geometry.index
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  const n = idx ? idx.count : pos.count
  let vol = 0
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(pos, idx ? idx.getX(i) : i)
    b.fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1)
    c.fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2)
    vol += a.dot(b.cross(c))
  }
  return vol * Math.sign(mesh.matrixWorld.determinant())
}

/**
 * Deixa cada malha com um índice próprio e com os triângulos virados para fora:
 * - o lado esquerdo do Z-Anatomy é o direito espelhado com os mesmos índices, então o `dedup`
 *   do pipeline junta os dois num índice só; o computeBoundsTree reordena o índice no lugar e
 *   a BVH da malha montada primeiro fica errada (o hover atravessava o peitoral direito);
 * - o espelhamento inverte o sentido dos triângulos do lado esquerdo (normais para dentro:
 *   o raycast pulava a face da frente e a luz do modo Anatômico vinha do lado errado).
 */
function fixTopology(meshes) {
  const seen = new Set()
  for (const o of meshes) {
    const g = o.geometry
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()])
    if (seen.has(g.index)) g.setIndex(g.index.clone())
    seen.add(g.index)
    if (signedVolume(o) < 0) {
      const arr = g.index.array
      for (let i = 0; i < arr.length; i += 3) { const t = arr[i + 1]; arr[i + 1] = arr[i + 2]; arr[i + 2] = t }
      g.index.needsUpdate = true
    }
  }
}

/**
 * Carrega o corpo anatômico (músculos individuais do Z-Anatomy) nos dois modos:
 * raio-x (ShaderMaterial aditivo) e anatômico (MeshPhysicalMaterial), com a mesma geometria.
 * Retorna { root, xrayRoot, fleshRoot, meshes, groups, fleshGroups, pickables, mats, fleshMats, fleshExtra,
 * top, setSex }. setSex('f' | 'm') deforma o corpo (feminino) ou volta ao original e devolve o topo.
 */
export async function loadAnatomy({ signal, onProgress, url = MODEL_URL } = {}) {
  const buf = await download(url, { signal, onProgress })
  signal?.throwIfAborted()
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.parseAsync(buf, '')
  signal?.throwIfAborted()

  const xrayRoot = gltf.scene
  const fleshRoot = new THREE.Group()
  const groups = {}
  const fleshGroups = {}
  const pickables = []
  const mats = []
  const fleshMats = []
  const meshes = []
  xrayRoot.traverse((o) => { if (o.isMesh) meshes.push(o) })
  xrayRoot.updateMatrixWorld(true)
  fixTopology(meshes) // antes das normais e da BVH, que dependem do índice
  meshes.forEach((o, i) => {
    const ex = o.userData // extras do nó: { muscle, part, side, layer, axis }
    const kind = ex.muscle === 'neutral' || ex.muscle === 'tendon' ? ex.muscle : ex.layer
    const look = LOOK[kind] || LOOK.sup
    o.geometry.computeVertexNormals()
    o.geometry.computeBoundsTree()
    const mat = xray(look.color || '#2fa8ff', { ...look, perp: perpOf(ex.axis || [0, 1, 0]) })
    mat.userData.k = look.k ?? 1
    o.material.dispose() // material padrão criado pelo GLTFLoader
    o.material = mat
    o.renderOrder = ex.layer === 'deep' ? 0 : 1
    o.userData = { muscle: ex.muscle, part: ex.part, side: ex.side, layer: ex.layer }
    mats.push(mat)
    // gêmeo realista: mesma geometria (e BVH), mesmo transform local
    const flesh = fleshMaterial(i, ex.muscle === 'tendon')
    const twin = new THREE.Mesh(o.geometry, flesh)
    twin.position.copy(o.position)
    twin.quaternion.copy(o.quaternion)
    twin.scale.copy(o.scale)
    twin.userData = { ...o.userData } // cópia: evita referência circular (o.userData.twin)
    o.userData.twin = twin
    fleshRoot.add(twin)
    fleshMats.push(flesh)
    if (ex.muscle !== 'tendon') pickables.push(o)
    if (ex.muscle !== 'neutral' && ex.muscle !== 'tendon') {
      ;(groups[ex.muscle] ||= []).push(mat)
      ;(fleshGroups[ex.muscle] ||= []).push(flesh)
    }
  })
  const box = new THREE.Box3().setFromObject(xrayRoot)
  // olhos nas órbitas do rosto (não selecionáveis; seguem a camada superficial)
  const eyes = buildEyes(meshes)
  const fleshExtra = eyes?.fleshMats || [] // materiais realistas fora do estado muscular (só o corte da varredura)
  if (eyes) {
    for (const e of eyes.xray) { xrayRoot.add(e); fleshRoot.add(e.userData.twin) }
    mats.push(...eyes.mats)
  }
  const all = eyes ? [...meshes, ...eyes.xray] : [...meshes] // camadas: músculos + olhos (+ mamas)
  // corpo feminino: matrixWorld ainda em espaço do modelo (xrayRoot sem pai)
  const female = prepareFemale({ meshes, eyes: eyes?.xray, xrayRoot, fleshRoot, mats, fleshMats })
  const setSex = (sex) => {
    const top = female.apply(sex)
    // mamas só existem para as camadas e o raycast no corpo feminino
    for (const b of female.breasts) {
      for (const list of [all, pickables]) {
        const i = list.indexOf(b)
        if (sex === 'f' && i < 0) list.push(b)
        if (sex !== 'f' && i >= 0) list.splice(i, 1)
      }
    }
    return top
  }
  const root = new THREE.Group()
  root.add(xrayRoot, fleshRoot)
  fleshRoot.visible = false
  return {
    root, xrayRoot, fleshRoot, groups, fleshGroups, pickables, mats, fleshMats, fleshExtra,
    meshes: all, top: box.max.y, setSex,
  }
}

/** Libera geometria, BVH e materiais do modelo. */
export function disposeAnatomy(root) {
  root.traverse((o) => {
    if (!o.isMesh) return
    o.geometry.disposeBoundsTree?.()
    o.geometry.dispose()
    o.material.dispose()
  })
}
