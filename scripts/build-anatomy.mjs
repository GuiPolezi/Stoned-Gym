/*
 * Pipeline do corpo 3D anatômico (etapa 1 do plan.md).
 *
 *   npm run build:anatomy
 *
 * 1. Baixa o FBX de músculos do Z-Anatomy (commit fixo) para scripts/.cache/ e confere o SHA-256.
 * 2. Lê com o FBXLoader do three (puro JS, nada baixado é executado).
 * 3. Filtra pelos músculos mapeados nos 15 grupos (MAP abaixo) + extras neutros + tendões.
 * 4. Normaliza para a cena atual: metros, pés em y = 0, centro em x/z = 0, frente para +z.
 * 5. Simplifica com orçamento de triângulos proporcional à área (densidade uniforme),
 *    quantiza e comprime com meshopt.
 * 6. Gera public/models/anatomy.glb, src/lib/anatomyMap.json e public/models/ATTRIBUTION.md.
 *
 * Licença do modelo: CC BY-SA 4.0 (Z-Anatomy, derivado do BodyParts3D). Ver ATTRIBUTION.md.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { dedup, prune, quantize, reorder, simplifyPrimitive, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const CACHE = join(ROOT, 'scripts', '.cache')
const SRC = {
  repo: 'LluisV/Z-Anatomy',
  commit: '4ef7d59f4a2cc002f65ebd2bbb395ae4df3a5faf',
  path: 'Resources/Models/FBX/MuscularSystem100.fbx',
  sha256: '4c19df534d5d84aabbce08604306aa0485b43e8a2483c72a95b569e1dfea2279',
}
const OUT_GLB = join(ROOT, 'public', 'models', 'anatomy.glb')
const OUT_MAP = join(ROOT, 'src', 'lib', 'anatomyMap.json')
const OUT_ATTR = join(ROOT, 'public', 'models', 'ATTRIBUTION.md')
const TARGET_TRIS = 280_000
const MIN_TRIS = 300 // piso por malha (músculos pequenos não "derretem")
const SIMPLIFY_ERROR = 0.02 // erro máximo relativo ao tamanho da malha

const HEAD_MAP = {
  // cabeça e pescoço (etapa 5): formam o rosto; fora dos grupos de treino. Ficam de fora o
  // platisma (lâmina sobre o pescoço e o alto do peito, "roubaria" o hover do peitoral), a fáscia
  // massetérica (cobre o masseter) e estruturas internas minúsculas.
  'Frontalis muscle': ['neutral', 'Frontal', 'sup'],
  'Occipitalis muscle': ['neutral', 'Occipital', 'sup'],
  'Temporalis muscle': ['neutral', 'Temporal', 'sup'],
  'Superficial part of masseter': ['neutral', 'Masseter (parte superficial)', 'sup'],
  'Deep part of masseter': ['neutral', 'Masseter (parte profunda)', 'deep'],
  'Orbital part of orbicularis oculi': ['neutral', 'Orbicular do olho (parte orbital)', 'sup'],
  'Palpebral part of orbicularis oculi': ['neutral', 'Orbicular do olho (parte palpebral)', 'sup'],
  'Corrugator supercilii': ['neutral', 'Corrugador do supercílio', 'deep'],
  'Procerus muscle': ['neutral', 'Prócero', 'sup'],
  'Nasalis muscle': ['neutral', 'Nasal', 'sup'],
  'Levator labii superioris': ['neutral', 'Levantador do lábio superior', 'sup'],
  'Levator anguli oris': ['neutral', 'Levantador do ângulo da boca', 'deep'],
  'Zygomaticus major muscle': ['neutral', 'Zigomático maior', 'sup'],
  'Zygomaticus minor muscle': ['neutral', 'Zigomático menor', 'sup'],
  'Risorius muscle': ['neutral', 'Risório', 'sup'],
  'Orbicularis oris muscle': ['neutral', 'Orbicular da boca', 'sup'],
  'Depressor anguli oris': ['neutral', 'Abaixador do ângulo da boca', 'sup'],
  'Depressor labii inferioris': ['neutral', 'Abaixador do lábio inferior', 'sup'],
  'Mentalis muscle': ['neutral', 'Mentual', 'sup'],
  'Splenius capitis muscle': ['neutral', 'Esplênio da cabeça', 'deep'],
  'Anterior belly of digastric muscle': ['neutral', 'Digástrico (ventre anterior)', 'sup'],
  'Posterior belly of digastric muscle': ['neutral', 'Digástrico (ventre posterior)', 'deep'],
  'Mylohyoid muscle': ['neutral', 'Milo-hióideo', 'deep'],
  'Sternohyoid muscle': ['neutral', 'Esterno-hióideo', 'sup'],
  'Omohyoid muscle': ['neutral', 'Omo-hióideo', 'sup'],
  'Epicranial aponeurosis': ['tendon', 'Aponeurose epicraniana', 'tendon'],
}
// a face tem músculos pequenos e cheios de detalhe: orçamento de triângulos maior
const HEAD_PARTS = new Set(Object.keys(HEAD_MAP))
const HEAD_BUDGET = 3

/*
 * Mapa: nome no FBX (sem o sufixo l/r) → [grupo, nome PT-BR, camada].
 * Grupos = chaves de src/lib/muscles.js; 'neutral' = sem grupo de treino; 'tendon' = tendões/aponeuroses.
 * Camada: 'sup' (superficial) | 'deep' (profundo) | 'tendon'.
 */
const MAP = {
  'Sternocostal head of pectoralis major muscle': ['chest', 'Peitoral maior (parte esternocostal)', 'sup'],
  'Clavicular head of pectoralis major muscle': ['chest', 'Peitoral maior (parte clavicular)', 'sup'],
  'Abdominal part of pectoralis major muscle': ['chest', 'Peitoral maior (parte abdominal)', 'sup'],
  'Pectoralis minor muscle': ['chest', 'Peitoral menor', 'deep'],

  'Clavicular part of deltoid muscle': ['shoulders', 'Deltoide anterior', 'sup'],
  'Acromial part of deltoid muscle': ['shoulders', 'Deltoide lateral', 'sup'],
  'Scapular spinal part of deltoid muscle': ['shoulders', 'Deltoide posterior', 'sup'],

  'Long head of biceps brachii': ['biceps', 'Bíceps braquial (cabeça longa)', 'sup'],
  'Short head of biceps brachii': ['biceps', 'Bíceps braquial (cabeça curta)', 'sup'],
  'Brachialis muscle': ['biceps', 'Braquial', 'deep'],
  'Coracobrachialis muscle': ['biceps', 'Coracobraquial', 'deep'],

  'Long head of triceps brachii': ['triceps', 'Tríceps braquial (cabeça longa)', 'sup'],
  'Lateral head of triceps brachii': ['triceps', 'Tríceps braquial (cabeça lateral)', 'sup'],
  'Medial head of triceps brachii': ['triceps', 'Tríceps braquial (cabeça medial)', 'deep'],
  'Anconeus muscle': ['triceps', 'Ancôneo', 'sup'],

  'Brachioradialis muscle': ['forearms', 'Braquiorradial', 'sup'],
  'Flexor carpi radialis': ['forearms', 'Flexor radial do carpo', 'sup'],
  'Humeral head of flexor carpi ulnaris': ['forearms', 'Flexor ulnar do carpo', 'sup'],
  'Ulnar head of flexor carpi ulnaris': ['forearms', 'Flexor ulnar do carpo', 'sup'],
  'Palmaris longus muscle': ['forearms', 'Palmar longo', 'sup'],
  'Humero-ulnar head of flexor digitorum superficialis': ['forearms', 'Flexor superficial dos dedos', 'deep'],
  'Radial head of flexor digitorum superficialis': ['forearms', 'Flexor superficial dos dedos', 'deep'],
  'Extensor carpi radialis longus': ['forearms', 'Extensor radial longo do carpo', 'sup'],
  'Extensor carpi radialis brevis': ['forearms', 'Extensor radial curto do carpo', 'sup'],
  'Extensor digitorum': ['forearms', 'Extensor dos dedos', 'sup'],
  'Humeral head of extensor carpi ulnaris': ['forearms', 'Extensor ulnar do carpo', 'sup'],
  'Ulnar head of extensor carpi ulnaris': ['forearms', 'Extensor ulnar do carpo', 'sup'],
  'Superficial head of pronator teres': ['forearms', 'Pronador redondo', 'sup'],
  'Deep head of pronator teres': ['forearms', 'Pronador redondo', 'deep'],

  'Rectus abdominis muscle': ['abs', 'Reto abdominal', 'sup'],
  'Transversus abdominis muscle': ['abs', 'Transverso do abdome', 'deep'],

  'External abdominal oblique muscle': ['obliques', 'Oblíquo externo', 'sup'],
  'Internal abdominal oblique muscle': ['obliques', 'Oblíquo interno', 'deep'],
  'Serratus anterior muscle': ['obliques', 'Serrátil anterior', 'sup'],

  'Descending part of trapezius muscle': ['traps', 'Trapézio (parte descendente)', 'sup'],
  'Transverse part of trapezius muscle': ['traps', 'Trapézio (parte transversa)', 'sup'],
  'Ascending part of trapezius muscle': ['traps', 'Trapézio (parte ascendente)', 'sup'],

  'Latissimus dorsi muscle': ['lats', 'Latíssimo do dorso', 'sup'],
  'Teres major muscle': ['lats', 'Redondo maior', 'sup'],
  'Teres minor muscle': ['lats', 'Redondo menor', 'deep'],
  'Rhomboid major muscle': ['lats', 'Romboide maior', 'deep'],
  'Rhomboid minor muscle': ['lats', 'Romboide menor', 'deep'],
  'Infraspinatus muscle': ['lats', 'Infraespinal', 'sup'],

  'Iliocostalis lumborum muscle': ['lowerback', 'Iliocostal do lombo', 'deep'],
  'Iliocostalis thoracis muscle': ['lowerback', 'Iliocostal do tórax', 'deep'],
  'Longissimus thoracis muscle': ['lowerback', 'Longuíssimo do tórax', 'deep'],
  'Spinalis thoracis muscle': ['lowerback', 'Espinhal do tórax', 'deep'],
  'Quadratus lumborum muscle': ['lowerback', 'Quadrado lombar', 'deep'],
  'Multifidus lumborum muscle': ['lowerback', 'Multífido (lombar)', 'deep'],
  'Multifidus thoracis muscle': ['lowerback', 'Multífido (torácico)', 'deep'],

  'Gluteus maximus muscle': ['glutes', 'Glúteo máximo', 'sup'],
  'Gluteus medius muscle': ['glutes', 'Glúteo médio', 'sup'],
  'Gluteus minimus muscle': ['glutes', 'Glúteo mínimo', 'deep'],
  'Tensor fasciae latae': ['glutes', 'Tensor da fáscia lata', 'sup'],

  'Rectus femoris muscle': ['quads', 'Reto femoral', 'sup'],
  'Vastus lateralis muscle': ['quads', 'Vasto lateral', 'sup'],
  'Vastus medialis muscle': ['quads', 'Vasto medial', 'sup'],
  'Vastus intermedius muscle': ['quads', 'Vasto intermédio', 'deep'],

  'Long head of biceps femoris': ['hamstrings', 'Bíceps femoral (cabeça longa)', 'sup'],
  'Short head of biceps femoris': ['hamstrings', 'Bíceps femoral (cabeça curta)', 'deep'],
  'Semitendinosus muscle': ['hamstrings', 'Semitendinoso', 'sup'],
  'Semimembranosus muscle': ['hamstrings', 'Semimembranoso', 'deep'],

  'Adductor magnus': ['adductors', 'Adutor magno', 'deep'],
  'Adductor longus': ['adductors', 'Adutor longo', 'sup'],
  'Adductor brevis': ['adductors', 'Adutor curto', 'deep'],
  'Gracilis muscle': ['adductors', 'Grácil', 'sup'],
  'Pectineus muscle': ['adductors', 'Pectíneo', 'sup'],

  'Medial head of gastrocnemius': ['calves', 'Gastrocnêmio (cabeça medial)', 'sup'],
  'Lateral head of gastrocnemius': ['calves', 'Gastrocnêmio (cabeça lateral)', 'sup'],
  'Soleus muscle': ['calves', 'Sóleo', 'sup'],

  'Sternocleidomastoid muscle': ['neutral', 'Esternocleidomastoideo', 'sup'],
  'Tibialis anterior muscle': ['neutral', 'Tibial anterior', 'sup'],
  'Extensor digitorum longus': ['neutral', 'Extensor longo dos dedos', 'sup'],
  'Sartorius muscle': ['neutral', 'Sartório', 'sup'],
  'Psoas major': ['neutral', 'Psoas maior', 'deep'],
  'Iliacus muscle': ['neutral', 'Ilíaco', 'deep'],

  ...HEAD_MAP,

  'Calcaneal tendon': ['tendon', 'Tendão do calcâneo', 'tendon'],
  'Iliotibial tract': ['tendon', 'Trato iliotibial', 'tendon'],
  'Linea alba': ['tendon', 'Linha alba', 'tendon'],
  'Posterior layer of thoracolumbar fascia': ['tendon', 'Fáscia toracolombar', 'tendon'],
  'Medial patellar retinaculum': ['tendon', 'Retináculo patelar medial', 'tendon'],
  'Lateral patellar retinaculum': ['tendon', 'Retináculo patelar lateral', 'tendon'],
}
const GROUPS = ['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'traps', 'lats', 'lowerback', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves']

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')

async function getSource() {
  const file = join(CACHE, 'MuscularSystem100.fbx')
  if (!existsSync(file)) {
    mkdirSync(CACHE, { recursive: true })
    const url = `https://github.com/${SRC.repo}/raw/${SRC.commit}/${SRC.path}`
    console.log('Baixando', url)
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Falha no download (${res.status})`)
    const data = Buffer.from(await res.arrayBuffer())
    // só grava no cache se o hash bater (download truncado/alterado não fica no disco)
    if (sha256(data) !== SRC.sha256) throw new Error(`SHA-256 do download diferente do esperado: ${sha256(data)}`)
    writeFileSync(file, data)
  }
  const buf = readFileSync(file)
  const got = sha256(buf)
  if (got !== SRC.sha256) throw new Error(`SHA-256 diferente do esperado: ${got}. Apague ${file} e rode de novo.`)
  return buf
}

async function loadFbx(buf) {
  // o FBXLoader espera um ambiente de navegador mínimo; sem texturas, nada disso é usado de fato
  globalThis.self ??= globalThis
  globalThis.window ??= globalThis
  globalThis.document ??= { createElementNS: () => ({ style: {} }) }
  const THREE = await import('three')
  const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js')
  const warn = console.warn
  console.warn = () => {} // avisos de material/textura irrelevantes do FBXLoader
  const root = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '')
  console.warn = warn
  root.updateMatrixWorld(true)
  return { THREE, root }
}

/** Extrai as malhas mapeadas em coordenadas do mundo (cm, como no FBX). */
function collect(THREE, root) {
  const parts = []
  const missing = new Set(Object.keys(MAP))
  root.traverse((o) => {
    if (!o.isMesh) return
    const raw = o.name.trim()
    const clean = (s) => s.replace(/^\(|\)$/g, '').replace(/_/g, ' ').trim()
    // o nome sem sufixo vale primeiro (estrutura central, ex.: linha alba); só então tenta o sufixo l/r
    let base = clean(raw)
    let side = 'C'
    if (!MAP[base] && /[lr]$/.test(raw)) {
      base = clean(raw.slice(0, -1))
      side = raw.at(-1).toUpperCase()
    }
    const m = MAP[base]
    if (!m) return
    missing.delete(base)
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld)
    const pos = g.attributes.position.array
    const idx = g.index ? g.index.array : null
    parts.push({ base, side, group: m[0], part: m[1], layer: m[2], pos: Float32Array.from(pos), idx: idx ? Uint32Array.from(idx) : null })
  })
  if (missing.size) throw new Error('Malhas do mapa não encontradas no FBX: ' + [...missing].join(', '))
  return parts
}

/** Converte para metros, pés em y = 0, centro em x/z = 0 e frente para +z. */
function normalize(parts) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p.pos[i + k]); max[k] = Math.max(max[k], p.pos[i + k]) }
  const c = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2]
  const centerZ = (name) => { const p = parts.find((x) => x.base === name); let s = 0; for (let i = 2; i < p.pos.length; i += 3) s += p.pos[i]; return s / (p.pos.length / 3) }
  // reto abdominal fica na frente da coluna (multífido): se estiver em -z, gira 180° em y
  const flip = centerZ('Rectus abdominis muscle') < centerZ('Multifidus lumborum muscle') ? -1 : 1
  for (const p of parts) {
    for (let i = 0; i < p.pos.length; i += 3) {
      p.pos[i] = ((p.pos[i] - c[0]) * flip) / 100
      p.pos[i + 1] = (p.pos[i + 1] - c[1]) / 100
      p.pos[i + 2] = ((p.pos[i + 2] - c[2]) * flip) / 100
    }
  }
  // lado esquerdo do corpo, olhando para +z, fica em +x
  const left = parts.find((x) => x.base === 'Vastus lateralis muscle' && x.side === 'L')
  let sx = 0
  for (let i = 0; i < left.pos.length; i += 3) sx += left.pos[i]
  if (sx <= 0) throw new Error('Orientação inesperada: vasto lateral esquerdo não está em +x')
  return { height: (max[1] - min[1]) / 100, flipped: flip === -1 }
}

/**
 * No Z-Anatomy, oblíquos e transverso incluem a aponeurose que cobre o reto abdominal pela frente.
 * Para o "tanquinho" aparecer como reto abdominal (tooltip e cor de estado), removemos os
 * triângulos dessas malhas que ficam na frente (z > 0) e dentro do contorno do reto
 * (|x| menor que a borda lateral do reto naquela altura, fatias de 1 cm).
 */
const APONEUROSIS = ['External abdominal oblique muscle', 'Internal abdominal oblique muscle', 'Transversus abdominis muscle']
function trimAponeuroses(parts) {
  const SLICE = 0.01
  const edge = new Map() // fatia de y → maior |x| do reto
  for (const p of parts.filter((x) => x.base === 'Rectus abdominis muscle')) {
    for (let i = 0; i < p.pos.length; i += 3) {
      const k = Math.floor(p.pos[i + 1] / SLICE)
      edge.set(k, Math.max(edge.get(k) || 0, Math.abs(p.pos[i])))
    }
  }
  let removed = 0
  for (const p of parts.filter((x) => APONEUROSIS.includes(x.base))) {
    const tri = p.idx ? p.idx.length / 3 : p.pos.length / 9
    const keep = []
    for (let t = 0; t < tri; t++) {
      const v = p.idx ? [p.idx[t * 3], p.idx[t * 3 + 1], p.idx[t * 3 + 2]] : [t * 3, t * 3 + 1, t * 3 + 2]
      const cx = (p.pos[v[0] * 3] + p.pos[v[1] * 3] + p.pos[v[2] * 3]) / 3
      const cy = (p.pos[v[0] * 3 + 1] + p.pos[v[1] * 3 + 1] + p.pos[v[2] * 3 + 1]) / 3
      const cz = (p.pos[v[0] * 3 + 2] + p.pos[v[1] * 3 + 2] + p.pos[v[2] * 3 + 2]) / 3
      const lim = edge.get(Math.floor(cy / SLICE))
      if (cz > 0 && lim != null && Math.abs(cx) < lim) removed++
      else keep.push(...v)
    }
    // reindexa só os vértices usados
    const remap = new Map()
    const pos = []
    const idx = keep.map((i) => {
      if (!remap.has(i)) { remap.set(i, pos.length / 3); pos.push(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]) }
      return remap.get(i)
    })
    p.pos = Float32Array.from(pos)
    p.idx = Uint32Array.from(idx)
  }
  return removed
}

/**
 * O lado esquerdo do Z-Anatomy é o direito espelhado: ao assar a matriz no FBXLoader, os
 * triângulos ficam virados para dentro (volume com sinal negativo). Desfaz trocando 2 vértices,
 * o que também evita que o dedup junte os índices dos dois lados num só.
 */
function fixWinding(parts) {
  let flipped = 0
  for (const p of parts) {
    if (!p.idx) p.idx = Uint32Array.from({ length: p.pos.length / 3 }, (_, i) => i)
    let vol = 0
    for (let t = 0; t < p.idx.length; t += 3) {
      const a = p.idx[t] * 3, b = p.idx[t + 1] * 3, c = p.idx[t + 2] * 3
      const [ax, ay, az] = [p.pos[a], p.pos[a + 1], p.pos[a + 2]]
      const [bx, by, bz] = [p.pos[b], p.pos[b + 1], p.pos[b + 2]]
      const [cx, cy, cz] = [p.pos[c], p.pos[c + 1], p.pos[c + 2]]
      vol += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)
    }
    if (vol >= 0) continue
    for (let t = 0; t < p.idx.length; t += 3) { const k = p.idx[t + 1]; p.idx[t + 1] = p.idx[t + 2]; p.idx[t + 2] = k }
    flipped++
  }
  return flipped
}

function area(pos, idx) {
  let a = 0
  const n = idx ? idx.length : pos.length / 3
  for (let t = 0; t < n; t += 3) {
    const [i, j, k] = idx ? [idx[t], idx[t + 1], idx[t + 2]] : [t, t + 1, t + 2]
    const ux = pos[j * 3] - pos[i * 3], uy = pos[j * 3 + 1] - pos[i * 3 + 1], uz = pos[j * 3 + 2] - pos[i * 3 + 2]
    const vx = pos[k * 3] - pos[i * 3], vy = pos[k * 3 + 1] - pos[i * 3 + 1], vz = pos[k * 3 + 2] - pos[i * 3 + 2]
    a += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2
  }
  return a
}

/** Eixo principal (PCA, iteração de potência) — direção das fibras para o shader. */
function principalAxis(pos) {
  const n = pos.length / 3
  const m = [0, 0, 0]
  for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) m[k] += pos[i + k] / n
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let i = 0; i < pos.length; i += 3) {
    const d = [pos[i] - m[0], pos[i + 1] - m[1], pos[i + 2] - m[2]]
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += d[a] * d[b]
  }
  let v = [0.3, 1, 0.2]
  for (let it = 0; it < 64; it++) {
    const w = [0, 1, 2].map((a) => C[a][0] * v[0] + C[a][1] * v[1] + C[a][2] * v[2])
    const len = Math.hypot(...w) || 1
    v = w.map((x) => x / len)
  }
  if (v[1] < 0) v = v.map((x) => -x) // sentido canônico: para cima
  return v.map((x) => +x.toFixed(4))
}

async function main() {
  const t0 = Date.now()
  const buf = await getSource()
  const { THREE, root } = await loadFbx(buf)
  const parts = collect(THREE, root)
  const { height, flipped } = normalize(parts)
  console.log(`Malhas selecionadas: ${parts.length} · altura ${height.toFixed(3)} m · girado 180°: ${flipped}`)
  console.log(`Aponeuroses sobre o reto abdominal: ${trimAponeuroses(parts).toLocaleString('pt-BR')} triângulos removidos`)
  console.log(`Sentido dos triângulos corrigido (lado espelhado): ${fixWinding(parts)} malhas`)

  const doc = new Document()
  doc.createBuffer()
  const scene = doc.createScene('anatomy')
  const map = {}
  const used = new Set()
  const heads = new Set() // nomes das malhas da cabeça (orçamento maior)
  for (const p of parts) {
    let name = `${p.group}.${slug(p.base.replace(/ muscle$/, ''))}.${p.side}`
    while (used.has(name)) name += '_'
    used.add(name)
    if (HEAD_PARTS.has(p.base)) heads.add(name)
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(p.pos))
    if (p.idx) prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(p.idx))
    const mesh = doc.createMesh(name).addPrimitive(prim)
    const extras = { muscle: p.group, part: p.part, side: p.side, layer: p.layer, axis: principalAxis(p.pos) }
    scene.addChild(doc.createNode(name).setMesh(mesh).setExtras(extras))
    map[name] = extras
  }

  // posições idênticas viram um vértice só (o FBX duplica por normal/UV; normais são recalculadas no app)
  await doc.transform(weld(), dedup())

  // orçamento proporcional à área: densidade de triângulos uniforme no corpo inteiro
  await MeshoptSimplifier.ready
  const meshes = doc.getRoot().listMeshes()
  const prims = meshes.map((m) => m.listPrimitives()[0])
  const info = meshes.map((m, i) => {
    const prim = prims[i]
    const pos = prim.getAttribute('POSITION').getArray()
    const idx = prim.getIndices().getArray()
    return { prim, tris: idx.length / 3, area: area(pos, idx), head: heads.has(m.getName()) }
  })
  const totalArea = info.reduce((a, x) => a + x.area, 0)
  const before = info.reduce((a, x) => a + x.tris, 0)
  for (const x of info) {
    const k = x.head ? HEAD_BUDGET : 1
    const budget = Math.max(MIN_TRIS * k, (TARGET_TRIS * x.area * k) / totalArea)
    const ratio = Math.min(1, budget / x.tris)
    if (ratio < 1) simplifyPrimitive(x.prim, { simplifier: MeshoptSimplifier, ratio, error: SIMPLIFY_ERROR })
  }
  const after = prims.reduce((a, p) => a + p.getIndices().getCount() / 3, 0)

  await MeshoptEncoder.ready
  doc.createExtension(KHRMeshQuantization).setRequired(true)
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
  await doc.transform(prune(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14 }))

  mkdirSync(dirname(OUT_GLB), { recursive: true })
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  const glb = await io.writeBinary(doc)
  writeFileSync(OUT_GLB, glb)

  const groups = Object.fromEntries(GROUPS.map((g) => [g, Object.values(map).filter((x) => x.muscle === g).length]))
  writeFileSync(OUT_MAP, JSON.stringify({ source: `${SRC.repo}@${SRC.commit.slice(0, 7)}`, height: +height.toFixed(4), nodes: map }, null, 1) + '\n')
  writeFileSync(OUT_ATTR, attribution())

  console.log(`Triângulos: ${before.toLocaleString('pt-BR')} → ${after.toLocaleString('pt-BR')}`)
  console.log(`anatomy.glb: ${(glb.byteLength / 1048576).toFixed(2)} MB · nós: ${Object.keys(map).length}`)
  console.log('Malhas por grupo:', JSON.stringify(groups))
  if (Object.values(groups).some((n) => n === 0)) throw new Error('Algum grupo ficou sem malha')
  console.log(`Pronto em ${((Date.now() - t0) / 1000).toFixed(1)} s`)
}

function attribution() {
  return `# Atribuição — modelo anatômico 3D

\`anatomy.glb\` (e \`src/lib/anatomyMap.json\`) é uma obra derivada, distribuída sob a licença
**Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)** —
https://creativecommons.org/licenses/by-sa/4.0/

## Fontes

- **"Z-Anatomy — The libre 3D atlas of anatomy — CC BY-SA 4.0"**
  Arquivo \`${SRC.path}\` do repositório https://github.com/${SRC.repo} (commit \`${SRC.commit}\`).
  Autores: Gauthier Kervyn (design, 3D, anatomia), Marcin Zielinski, Lluís Vinent.
- **"BodyParts3D, © The Database Center for Life Science"** (Kousaku Okubo), modelo original
  do qual o Z-Anatomy deriva — https://dbarchive.biosciencedbc.jp/en/bodyparts3d/

## Modificações feitas pelo Stoned Gym

Seleção de ${Object.keys(MAP).length} estruturas musculares e tendíneas (por lado), conversão de FBX para glTF,
mudança de escala (cm → m), reposicionamento, simplificação da malha (meshoptimizer),
quantização e compressão meshopt, remoção de normais/UVs, nomes de nós e metadados
(grupo muscular, nome em português, camada, eixo principal). Gerado por \`scripts/build-anatomy.mjs\`.

No aplicativo, o corpo feminino é o mesmo modelo deformado em tempo de execução
(\`src/components/body3d/female.js\`: proporções e volume mamário aproximado) — também uma
modificação sob esta licença.

O restante do código do Stoned Gym não é coberto por esta licença.
`
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
