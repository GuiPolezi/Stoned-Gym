import * as THREE from 'three'
import { MUSCLES } from '../../lib/muscles'
import { xray } from './xray'

/* Corpo procedural (primitivas): aparece enquanto o modelo anatômico carrega e se ele falhar. */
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

export function buildBody() {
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
