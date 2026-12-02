import { Suspense, lazy, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap } from '../shared/a11y'
import { MODEL_URL } from '../shared/routes'

const Body3D = lazy(() => import('../../components/Body3D'))

/*
 * "Abrir corpo": o 3D em tela cheia, a única cena viva do T04. Enquanto ele está aberto o
 * shader líquido da Início é desmontado (T04.jsx), então nunca há dois contextos WebGL.
 * Raio-X: a ilha escura do app, que contrasta com o papel osso.
 */
export default function Body04({ onClose, status, exercises, sex, reduce, onPlan }) {
  const ref = useRef(null)
  useFocusTrap(ref, true, onClose)

  useEffect(() => {
    const html = document.documentElement, prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => { html.style.overflow = prev }
  }, [])

  return createPortal(
    <div className="t4-body" role="dialog" aria-modal="true" aria-labelledby="t4-body-h" ref={ref}>
      <div className="t4-body-head">
        <h2 id="t4-body-h" className="t4-body-title">Corpo</h2>
        <p className="t4-body-sub">Vermelho: descansando. Clique num músculo para ver o estado e os exercícios.</p>
        <button type="button" className="t4-btn t4-btn-ink" onClick={onClose}>Fechar <kbd>Esc</kbd></button>
      </div>
      <div className="t4-body-stage">
        <Suspense fallback={<div className="body3d" style={{ height: '100%' }} />}>
          <Body3D
            persistMode={false} startMode="xray" height="100%" className="t4-body3d" modelUrl={MODEL_URL}
            status={status} exercises={exercises} sex={sex} still={reduce} autoRotate={!reduce} onPlan={onPlan}
          />
        </Suspense>
      </div>
    </div>,
    document.body,
  )
}
