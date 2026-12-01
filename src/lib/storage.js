/*
 * Persistência do Stoned Gym.
 *  1. localStorage (sempre) — cache rápido deste navegador
 *  2. Nuvem (quando publicado como artifact no Claude): db privado do visitante,
 *     para os dados sobreviverem entre dispositivos/navegadores
 *  3. IndexedDB — arquivos de vídeo enviados (ficam só neste navegador)
 */

const LS = {
  get(k, fallback = null) {
    try {
      const v = localStorage.getItem(k)
      return v ? JSON.parse(v) : fallback
    } catch {
      return fallback
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v))
      return true
    } catch {
      return false
    }
  },
  del(k) {
    try { localStorage.removeItem(k) } catch { /* ignore */ }
  },
}

/* ---------------- nuvem (opcional) ---------------- */
let cloud = null // { db, uid }
let cloudReady = null
const listeners = new Set()
let status = 'local'
const setStatus = (s) => { status = s; listeners.forEach((f) => f(s)) }
export const onSyncStatus = (f) => { listeners.add(f); f(status); return () => listeners.delete(f) }

export function initCloud() {
  if (cloudReady) return cloudReady
  cloudReady = (async () => {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') return null
      const timeout = new Promise((r) => setTimeout(() => r(null), 10000))
      const db = await Promise.race([window.claude.use('db'), timeout])
      const user = await Promise.race([window.claude.use('user'), timeout])
      if (!db || !user) return null
      const uid = await user.id()
      if (!uid) return null
      cloud = { db, uid }
      setStatus('cloud')
      return cloud
    } catch {
      return null
    }
  })()
  return cloudReady
}

const safeId = (s) => s.toLowerCase().replace(/[^a-z0-9_\-.]/g, '_').slice(0, 60)
const cloudDoc = (name) => cloud.db.doc(`data/users/${cloud.uid}/${name}`)

const queues = {}
function queueWrite(name, body) {
  const prev = queues[name] || Promise.resolve()
  queues[name] = prev
    .then(() => cloudDoc(name).set(body))
    .then(() => setStatus('cloud'))
    .catch((e) => { console.warn('sync', e); setStatus('cloud-error') })
  return queues[name]
}

/* ---------------- contas ---------------- */
export function getAccounts() { return LS.get('sg:accounts', {}) }

export async function syncAccountsFromCloud() {
  const c = await initCloud()
  if (!c) return getAccounts()
  try {
    const snap = await cloudDoc('sg_accounts').get()
    const remote = snap.exists ? snap.data().accounts || {} : {}
    const merged = { ...remote, ...getAccounts() }
    LS.set('sg:accounts', merged)
    if (JSON.stringify(merged) !== JSON.stringify(remote)) queueWrite('sg_accounts', { accounts: merged })
    return merged
  } catch {
    return getAccounts()
  }
}

export function saveAccounts(acc) {
  LS.set('sg:accounts', acc)
  if (cloud) queueWrite('sg_accounts', { accounts: acc })
}

/* ---------------- dados do usuário ---------------- */
export function loadLocalData(username) { return LS.get('sg:data:' + username) }

export async function loadData(username) {
  const local = loadLocalData(username)
  const c = await initCloud()
  if (!c) return local
  try {
    const snap = await cloudDoc('sg_u_' + safeId(username)).get()
    if (snap.exists) {
      const remote = JSON.parse(snap.data().json || 'null')
      if (remote && (!local || (remote.updatedAt || 0) > (local.updatedAt || 0))) {
        LS.set('sg:data:' + username, remote)
        return remote
      }
    }
  } catch { /* offline */ }
  return local
}

const timers = {}
export function saveData(username, data) {
  const ok = LS.set('sg:data:' + username, data)
  if (!ok) setStatus('local-full')
  if (!cloud) return
  clearTimeout(timers[username])
  setStatus('cloud-saving')
  timers[username] = setTimeout(() => {
    let json = JSON.stringify(data)
    if (json.length > 240000) {
      // muito grande para um documento: envia sem imagens enviadas (ficam locais)
      const slim = structuredClone(data)
      for (const area of ['gym']) for (const b of slim[area].blocks) for (const d of b.days) for (const e of d.exercises || []) if (e.image && e.image.startsWith('data:')) e.image = ''
      json = JSON.stringify(slim)
    }
    queueWrite('sg_u_' + safeId(username), { json, updatedAt: data.updatedAt })
  }, 1200)
}

export const session = {
  get: () => LS.get('sg:session'),
  set: (u) => LS.set('sg:session', u),
  clear: () => LS.del('sg:session'),
}

/* ---------------- vídeos locais (IndexedDB) ---------------- */
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('stoned-gym-media', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('files')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
export async function putMedia(id, blob) {
  const db = await idb()
  return new Promise((res, rej) => {
    const tx = db.transaction('files', 'readwrite')
    tx.objectStore('files').put(blob, id)
    tx.oncomplete = () => res(id)
    tx.onerror = () => rej(tx.error)
  })
}
export async function getMedia(id) {
  const db = await idb()
  return new Promise((res, rej) => {
    const tx = db.transaction('files', 'readonly')
    const rq = tx.objectStore('files').get(id)
    rq.onsuccess = () => res(rq.result || null)
    rq.onerror = () => rej(rq.error)
  })
}

/* ---------------- senha ---------------- */
const enc = new TextEncoder()
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
export async function hashPassword(password, saltHex) {
  const salt = saltHex || toHex(crypto.getRandomValues(new Uint8Array(16)))
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 120000, hash: 'SHA-256' }, key, 256)
  return { salt, hash: toHex(bits) }
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
