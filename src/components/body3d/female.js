import * as THREE from 'three'
import { xray } from './xray'

/*
 * Corpo feminino por deformação do modelo anatômico (o Z-Anatomy só tem o corpo masculino).
 * Tudo em espaço do modelo (y = 0 no chão, frente em +z, lado direito em x < 0):
 * - altura × 0,93 e largura/profundidade × 0,95;
 * - perfil por altura (SX): ombros e tórax mais estreitos, cintura fina, pelve e quadril largos,
 *   voltando ao normal no joelho; pescoço e cabeça um pouco mais estreitos;
 * - tronco e pernas escalam em x em torno do centro do corpo (limitado a |x| ≤ E, para a borda do
 *   ombro andar junto com o braço); o braço inteiro só se desloca com o ombro (não entorta ao
 *   cruzar cintura e quadril) e afina em torno do próprio eixo; canelas afinam em torno da perna;
 * - mamas: volume de tecido (aproximação, não anatomia glandular) sobre o peitoral maior.
 * Os gêmeos realistas compartilham a geometria: deformar uma vez vale para os dois modos.
 */

const HY = 0.93 // altura
const HXZ = 0.95 // largura e profundidade
const E = 0.18 // meia largura do tronco onde o ombro encontra o braço (m)
const ARM_THIN = 0.92
const LEG_THIN = 0.94
// [y do modelo masculino (m), fator em x] — de pé, altura 1,68 m
const SX = [
  [0, 1], [0.46, 1], [0.66, 1.05], [0.84, 1.09], [0.96, 1.03], [1.05, 0.88],
  [1.16, 0.91], [1.28, 0.91], [1.4, 0.88], [1.47, 0.9], [1.56, 0.92], [1.7, 0.95],
]
const ARM_GROUPS = new Set(['biceps', 'triceps', 'forearms'])
const BREAST = 'Mama (tecido mamário)'

const smooth = (t) => t * t * (3 - 2 * t)
/** Fator do perfil na altura y: knots ligados por smoothstep (sem degraus nem quinas). */
function sxAt(y) {
  if (y <= SX[0][0]) return SX[0][1]
  for (let i = 1; i < SX.length; i++) {
    const [y1, v1] = SX[i]
    if (y <= y1) {
      const [y0, v0] = SX[i - 1]
      return v0 + (v1 - v0) * smooth((y - y0) / (y1 - y0))
    }
  }
  return SX[SX.length - 1][1]
}
const SHOULDER = sxAt(1.36) - 1 // deslocamento relativo do ombro, aplicado ao braço inteiro

/** Braço = grupos do braço ou malha neutra fora do tronco, abaixo do ombro (antebraço, mão…). */
function isArm(m, box) {
  if (ARM_GROUPS.has(m.userData.muscle)) return true
  const c = box.getCenter(new THREE.Vector3())
  return Math.abs(c.x) > 0.17 && c.y < 1.3
}

/** Eixo de cada braço: centroide (x, z) dos vértices por faixa de altura de 3 cm. */
function armAxis(list) {
  const BIN = 0.03
  const acc = { L: new Map(), R: new Map() }
  const v = new THREE.Vector3()
  for (const it of list) {
    if (!it.arm) continue
    const p = it.orig
    for (let i = 0; i < p.length; i += 3) {
      v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(it.M)
      const side = v.x < 0 ? 'R' : 'L'
      const k = Math.round(v.y / BIN)
      const a = acc[side].get(k) || [0, 0, 0]
      a[0] += v.x; a[1] += v.z; a[2]++
      acc[side].set(k, a)
    }
  }
  const out = {}
  for (const side of ['L', 'R']) {
    const keys = [...acc[side].keys()].sort((a, b) => a - b)
    out[side] = { min: keys[0], max: keys[keys.length - 1], at: new Map(keys.map((k) => [k, acc[side].get(k)])) }
  }
  // centro do braço na altura y (interpola entre as faixas vizinhas; faixas vazias usam a mais próxima)
  return (side, y) => {
    const ax = out[side]
    const f = Math.min(ax.max, Math.max(ax.min, y / BIN))
    const get = (k) => {
      for (let d = 0; d < 20; d++) {
        const a = ax.at.get(k - d) || ax.at.get(k + d)
        if (a) return a
      }
      return [0, 0, 1]
    }
    const a = get(Math.floor(f)), b = get(Math.ceil(f)), t = f - Math.floor(f)
    return [(a[0] / a[2]) * (1 - t) + (b[0] / b[2]) * t, (a[1] / a[2]) * (1 - t) + (b[1] / b[2]) * t]
  }
}

/** Ponto do modelo masculino → feminino (out recebe o resultado). */
function warp(v, arm, axis, out) {
  const { x, y, z } = v
  const s = sxAt(y)
  let nx = x, nz = z
  if (arm) {
    const [cx, cz] = axis(x < 0 ? 'R' : 'L', y)
    nx = cx + (x - cx) * ARM_THIN + Math.sign(x) * E * SHOULDER
    nz = cz + (z - cz) * ARM_THIN
  } else {
    nx = x + Math.sign(x) * Math.min(Math.abs(x), E) * (s - 1)
    nz = z * (1 + 0.5 * (s - 1))
    // canelas: afinam em torno do centro de cada perna, sumindo até o joelho
    const k = 1 + (LEG_THIN - 1) * (1 - smooth(THREE.MathUtils.clamp((y - 0.42) / 0.12, 0, 1)))
    if (k !== 1) {
      const c = Math.sign(x) * 0.085
      nx = c + (nx - c) * k
      nz = -0.03 + (nz + 0.03) * k
    }
  }
  return out.set(nx * HXZ, y * HY, nz * HXZ)
}

/** Mama: elipsoide com o polo superior achatado (encosta no tórax) e o inferior mais cheio. */
function breastGeometry(r) {
  const g = new THREE.SphereGeometry(1, 40, 28)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i)
    let z = p.getZ(i)
    if (z > 0) z *= y > 0 ? 1 - 0.6 * y : 1 + 0.12 * -y
    p.setXYZ(i, x * r.x, y * r.y - (z > 0 && y < 0 ? 0.25 * r.y * z * -y : 0), z * r.z)
  }
  g.computeVertexNormals()
  return g
}

/** Tecido mamário no modo Anatômico: rosado, com sheen; userData igual ao dos músculos (hover). */
function tissueMaterial() {
  const base = new THREE.Color('#c9806d')
  const mat = new THREE.MeshPhysicalMaterial({
    color: base, roughness: 0.5, sheen: 0.4, sheenRoughness: 0.55, sheenColor: new THREE.Color('#f2b3a0'),
    clearcoat: 0.1, clearcoatRoughness: 0.45,
  })
  mat.userData = { base, week: 0, hot: 0, amount: 0, hover: 0, heat: new THREE.Color(), heatMix: 0 }
  return mat
}

/**
 * Prepara a troca de sexo. `meshes` = músculos (Mesh) com matrixWorld em espaço do modelo;
 * `eyes` = grupos do raio-x dos olhos (com o gêmeo em userData.twin). As mamas entram na árvore
 * (invisíveis no corpo masculino) e os materiais delas em `mats`/`fleshMats`.
 * Retorna { apply(sex) → topo do corpo, breasts }; quem chama põe/tira as mamas das listas.
 */
export function prepareFemale({ meshes, eyes, xrayRoot, fleshRoot, mats, fleshMats }) {
  const v = new THREE.Vector3(), w = new THREE.Vector3()
  const list = meshes.map((m) => {
    const g = m.geometry
    g.computeBoundingBox()
    const box = g.boundingBox.clone().applyMatrix4(m.matrixWorld)
    // posição original em float (o Int16 quantizado não comporta a deformação)
    const src = g.attributes.position
    const orig = new Float32Array(src.count * 3)
    for (let i = 0; i < src.count; i++) orig.set([src.getX(i), src.getY(i), src.getZ(i)], i * 3)
    const M = m.matrixWorld.clone()
    return { m, M, Mi: M.clone().invert(), orig, arm: isArm(m, box), float: false }
  })
  const axis = armAxis(list)
  const eyePos = (eyes || []).map((e) => ({ e, p: e.position.clone(), s: e.scale.clone() }))

  // mamas: posicionadas pelo peitoral maior já deformado de cada lado
  const breasts = []
  for (const side of ['R', 'L']) {
    const pecs = list.filter((it) => it.m.userData.side === side && it.m.userData.part?.startsWith('Peitoral maior'))
    if (!pecs.length) continue
    const box = new THREE.Box3()
    const pts = []
    for (const it of pecs) {
      for (let i = 0; i < it.orig.length; i += 3) {
        v.set(it.orig[i], it.orig[i + 1], it.orig[i + 2]).applyMatrix4(it.M)
        warp(v, it.arm, axis, w)
        box.expandByPoint(w)
        pts.push(w.x, w.y, w.z)
      }
    }
    const sgn = side === 'R' ? -1 : 1
    const c = new THREE.Vector3(sgn * 0.098, box.min.y + 0.26 * (box.max.y - box.min.y), 0)
    // superfície do peitoral perto do centro: maior z num raio de 2,5 cm
    let zs = -Infinity
    for (let i = 0; i < pts.length; i += 3) {
      if (Math.hypot(pts[i] - c.x, pts[i + 1] - c.y) < 0.025) zs = Math.max(zs, pts[i + 2])
    }
    if (!Number.isFinite(zs)) zs = box.max.z
    const r = new THREE.Vector3(0.057, 0.053, 0.05)
    c.z = zs - 0.42 * r.z
    const geo = breastGeometry(r)
    const xm = xray('#7fdcff', { power: 2.2, base: 0.0, intensity: 0.26, fiber: 0 })
    const fm = tissueMaterial()
    const xMesh = new THREE.Mesh(geo, xm)
    const fMesh = new THREE.Mesh(geo, fm)
    for (const o of [xMesh, fMesh]) {
      o.position.copy(c)
      o.rotation.set(-0.12, sgn * 0.22, 0) // levemente para baixo e para fora
      o.visible = false
    }
    xMesh.renderOrder = 1
    const ud = { muscle: 'neutral', part: BREAST, side, layer: 'sup' }
    fMesh.userData = { ...ud }
    xMesh.userData = { ...ud, twin: fMesh }
    geo.computeBoundsTree()
    xrayRoot.add(xMesh)
    fleshRoot.add(fMesh)
    mats.push(xm)
    fleshMats.push(fm)
    breasts.push(xMesh)
  }

  let top = 0
  const apply = (sex) => {
    const fem = sex === 'f'
    top = 0
    for (const it of list) {
      const g = it.m.geometry
      if (!fem && !it.float) { // nunca deformada: continua quantizada (boundingBox do prepare)
        top = Math.max(top, g.boundingBox.clone().applyMatrix4(it.M).max.y)
        continue
      }
      if (!it.float) {
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(it.orig.length), 3))
        it.float = true
      }
      const pos = g.attributes.position.array
      for (let i = 0; i < pos.length; i += 3) {
        v.set(it.orig[i], it.orig[i + 1], it.orig[i + 2])
        if (fem) {
          v.applyMatrix4(it.M)
          warp(v, it.arm, axis, w)
          v.copy(w).applyMatrix4(it.Mi)
        }
        pos[i] = v.x; pos[i + 1] = v.y; pos[i + 2] = v.z
      }
      g.attributes.position.needsUpdate = true
      g.computeVertexNormals()
      g.computeBoundingBox()
      g.computeBoundingSphere()
      g.disposeBoundsTree()
      g.computeBoundsTree()
      top = Math.max(top, g.boundingBox.clone().applyMatrix4(it.M).max.y)
    }
    for (const { e, p, s } of eyePos) {
      const twin = e.userData.twin
      if (fem) warp(p, false, axis, e.position)
      else e.position.copy(p)
      e.scale.copy(s).multiplyScalar(fem ? HXZ : 1)
      twin.position.copy(e.position)
      twin.scale.copy(e.scale)
    }
    for (const b of breasts) { b.visible = fem; b.userData.twin.visible = fem }
    return top
  }
  return { apply, breasts }
}
