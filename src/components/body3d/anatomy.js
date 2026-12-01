import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh'
import { xray, perpOf } from './xray'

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

/**
 * Carrega o corpo anatômico (músculos individuais do Z-Anatomy) já pronto para o raio-x.
 * Retorna { root, groups: { grupo: [ShaderMaterial] }, pickables: Mesh[], mats, top }.
 */
export async function loadAnatomy({ signal, onProgress } = {}) {
  const buf = await download(MODEL_URL, { signal, onProgress })
  signal?.throwIfAborted()
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.parseAsync(buf, '')
  signal?.throwIfAborted()

  const root = gltf.scene
  const groups = {}
  const pickables = []
  const mats = []
  root.traverse((o) => {
    if (!o.isMesh) return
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
    if (ex.muscle !== 'tendon') pickables.push(o)
    if (ex.muscle !== 'neutral' && ex.muscle !== 'tendon') (groups[ex.muscle] ||= []).push(mat)
  })
  const box = new THREE.Box3().setFromObject(root)
  return { root, groups, pickables, mats, top: box.max.y }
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
