import * as THREE from 'three'
import { xray } from './xray'

/*
 * Olhos procedurais para o rosto do modelo anatômico (o Z-Anatomy de músculos não tem globo
 * ocular). Cada olho é posicionado pela fenda da parte palpebral do orbicular do olho.
 * Raio-X: globo com o shader neutro + íris em anel brilhante. Anatômico: esclera com clearcoat,
 * íris e pupila.
 */
const R = 0.0118 // raio do globo ocular (~24 mm de diâmetro)

function eyeAt(center) {
  const xrayEye = new THREE.Group()
  const fleshEye = new THREE.Group()
  xrayEye.position.copy(center)
  fleshEye.position.copy(center)

  const ball = new THREE.SphereGeometry(R, 32, 24)
  const irisGeo = new THREE.CircleGeometry(R * 0.45, 40)
  const ringGeo = new THREE.RingGeometry(R * 0.18, R * 0.45, 40)
  const pupilGeo = new THREE.CircleGeometry(R * 0.18, 24)

  // raio-x: o globo segue o visual dos músculos neutros; a íris é um anel que brilha
  const ballX = xray('#7fdcff', { power: 2.2, base: 0.02, intensity: 0.4 })
  const ringX = xray('#b8f6ff', { power: 0.2, base: 0.6, intensity: 0.85 })
  const ring = new THREE.Mesh(ringGeo, ringX)
  ring.position.z = R * 0.9
  xrayEye.add(new THREE.Mesh(ball, ballX), ring)

  // anatômico: esclera úmida (clearcoat), íris castanha e pupila
  const sclera = new THREE.MeshPhysicalMaterial({ color: '#efe9df', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 })
  const irisM = new THREE.MeshPhysicalMaterial({ color: '#5a3d2b', roughness: 0.45, clearcoat: 1, clearcoatRoughness: 0.05 })
  const pupilM = new THREE.MeshPhysicalMaterial({ color: '#080808', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 })
  const iris = new THREE.Mesh(irisGeo, irisM)
  iris.position.z = R * 0.9
  const pupil = new THREE.Mesh(pupilGeo, pupilM)
  pupil.position.z = R * 0.905
  fleshEye.add(new THREE.Mesh(ball.clone(), sclera), iris, pupil)

  return { xrayEye, fleshEye, mats: [ballX, ringX], fleshMats: [sclera, irisM, pupilM] }
}

/**
 * Cria os dois olhos a partir das malhas do modelo. Retorna grupos para o raio-x e para o modo
 * Anatômico (o do raio-x leva o do anatômico em userData.twin, como os músculos, para as
 * camadas esconderem os dois juntos), ou null se o modelo não tiver as pálpebras.
 */
export function buildEyes(meshes) {
  const out = { xray: [], mats: [], fleshMats: [] }
  for (const side of ['L', 'R']) {
    const lid = meshes.find((m) => m.userData.part === 'Orbicular do olho (parte palpebral)' && m.userData.side === side)
    if (!lid) {
      console.warn('[Body3D] pálpebra não encontrada no modelo: rosto sem olhos')
      return null
    }
    const box = new THREE.Box3().setFromObject(lid)
    const c = box.getCenter(new THREE.Vector3())
    c.z = box.max.z - R * 1.05 // córnea logo atrás da frente das pálpebras (rosto voltado para +z)
    const e = eyeAt(c)
    e.xrayEye.userData = { layer: 'sup', twin: e.fleshEye, eye: true }
    e.xrayEye.renderOrder = 1
    out.xray.push(e.xrayEye)
    out.mats.push(...e.mats)
    out.fleshMats.push(...e.fleshMats)
  }
  return out
}
