import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { getAccounts, hashPassword, loadData, saveAccounts, saveData, session, syncAccountsFromCloud, initCloud } from './lib/storage'
import { seedData } from './lib/model'

const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)
// exportado para os templates de design (src/templates) servirem um store em sandbox às telas atuais
export const StoreContext = Ctx

export function StoreProvider({ children }) {
  const [user, setUser] = useState(null)
  const [data, setData] = useState(null)
  const [booting, setBooting] = useState(true)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        initCloud()
        const u = session.get()
        if (u) {
          await syncAccountsFromCloud()
          const d = await loadData(u)
          if (alive && d) { setUser(u); setData(d) }
        }
      } finally {
        // sem isso, uma falha no boot deixaria a tela de carregamento presa para sempre (cai no login)
        if (alive) setBooting(false)
      }
    })()
    return () => { alive = false }
  }, [])

  const login = useCallback(async (username, password) => {
    const name = username.trim().toLowerCase()
    const acc = await syncAccountsFromCloud()
    const a = acc[name]
    if (!a) throw new Error('Usuário não encontrado.')
    const { hash } = await hashPassword(password, a.salt)
    if (hash !== a.hash) throw new Error('Senha incorreta.')
    const d = (await loadData(name)) || seedData()
    session.set(name)
    setUser(name)
    setData(d)
  }, [])

  const register = useCallback(async (username, password) => {
    const name = username.trim().toLowerCase()
    if (!/^[a-z0-9_.-]{3,24}$/.test(name)) throw new Error('Usuário: 3–24 caracteres (letras, números, _ . -).')
    if (password.length < 4) throw new Error('A senha precisa ter pelo menos 4 caracteres.')
    const acc = await syncAccountsFromCloud()
    if (acc[name]) throw new Error('Esse usuário já existe.')
    const { salt, hash } = await hashPassword(password)
    saveAccounts({ ...getAccounts(), [name]: { salt, hash, createdAt: Date.now() } })
    const d = seedData({ name: username.trim() })
    saveData(name, d)
    session.set(name)
    setUser(name)
    setData(d)
  }, [])

  const logout = useCallback(() => {
    session.clear()
    setUser(null)
    setData(null)
  }, [])

  const update = useCallback((fn) => {
    setData((prev) => {
      const next = structuredClone(prev)
      fn(next)
      next.updatedAt = Date.now()
      saveData(user, next)
      return next
    })
  }, [user])

  const replaceData = useCallback((d) => {
    d.updatedAt = Date.now()
    saveData(user, d)
    setData(d)
  }, [user])

  return <Ctx.Provider value={{ user, data, booting, login, register, logout, update, replaceData }}>{children}</Ctx.Provider>
}
