import { useCallback, useMemo, useState } from 'react'
import { StoreContext } from '../../store'
import { loadLocalData, session } from '../../lib/storage'
import { demoData } from './demo'
import { TplCtx } from './info'
import { exitToApp, wantsDemo } from './routes'

/*
 * Dados dos templates: lê o usuário logado neste navegador (sem nuvem, sem gravar nada);
 * sem sessão, monta uma conta de demonstração. Toda mudança (marcar treino, editar plano…)
 * fica só na memória desta aba — o localStorage real nunca é tocado.
 */

function initialState() {
  // ?demo força a conta de demonstração (útil para comparar templates com os mesmos dados)
  if (wantsDemo()) return { user: 'demo', data: demoData(), demo: true }
  let u = null, d = null
  try {
    u = session.get()
    d = u ? loadLocalData(u) : null
  } catch { /* storage bloqueado */ }
  return d ? { user: u, data: structuredClone(d), demo: false } : { user: 'demo', data: demoData(), demo: true }
}

export function TemplateStore({ children }) {
  const [state, setState] = useState(initialState) // leitura única e síncrona do localStorage

  const update = useCallback((fn) => {
    setState((s) => {
      const next = structuredClone(s.data)
      fn(next)
      next.updatedAt = Date.now()
      return { ...s, data: next } // só memória
    })
  }, [])
  const replaceData = useCallback((d) => setState((s) => ({ ...s, data: { ...d, updatedAt: Date.now() } })), [])

  const store = useMemo(() => ({
    user: state.user, data: state.data, booting: !state.data,
    update, replaceData,
    logout: exitToApp, // "Sair" dentro de um template volta para o app
    login: async () => { throw new Error('Indisponível nos templates.') },
    register: async () => { throw new Error('Indisponível nos templates.') },
  }), [state, update, replaceData])

  const info = useMemo(() => ({ demo: state.demo }), [state.demo])
  return (
    <StoreContext.Provider value={store}>
      <TplCtx.Provider value={info}>{children}</TplCtx.Provider>
    </StoreContext.Provider>
  )
}
