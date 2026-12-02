import { Suspense, lazy, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap } from '../shared/a11y'
import { MODEL_URL } from '../shared/routes'

const Body3D = lazy(() => import('../../components/Body3D'))

/*
 * O corpo 3D sob demanda: folha lateral (no celular, tela cheia), modo Anatômico, parado
 * em reduced motion. Foco preso, Esc fecha e o foco volta a "Ver o corpo em 3D".
 * Montar o Body3D só aqui mantém o Início leve: o three.js baixa quando a folha abre.
 */
export default function BodySheet({ onClose, status, exercises, sex, reduce, onPlan }) {
  const ref = useRef(null)
  useFocusTrap(ref, true, onClose)

  // a página atrás não rola com a folha aberta
  useEffect(() => {
    const html = document.documentElement, prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => { html.style.overflow = prev }
  }, [])

  return createPortal(
    <div className="t3-sheet-bg" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="t3-sheet" role="dialog" aria-modal="true" aria-labelledby="t3-sheet-h" ref={ref}>
        <div className="t3-sheet-head">
          <h2 id="t3-sheet-h">O corpo hoje</h2>
          <button type="button" className="t3-btn t3-btn-2 t3-btn-sm" onClick={onClose}>Fechar</button>
        </div>
        <div className="t3-sheet-body">
          <Suspense fallback={<div className="body3d" style={{ height: '100%' }} />}>
            <Body3D persistMode={false}
              height="100%" className="t3-body3d" clearColor="#141514" modelUrl={MODEL_URL} startMode="anatomy"
              status={status} exercises={exercises} sex={sex} autoRotate={false} still={reduce} onPlan={onPlan}
            />
          </Suspense>
        </div>
      </div>
    </div>,
    document.body,
  )
}
