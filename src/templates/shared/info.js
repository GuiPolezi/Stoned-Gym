import { createContext, useContext } from 'react'

export const TplCtx = createContext({ demo: true })
/** { demo: boolean } — true quando os dados são da conta de demonstração. */
export const useTplInfo = () => useContext(TplCtx)
