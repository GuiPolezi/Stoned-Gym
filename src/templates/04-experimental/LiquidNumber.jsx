import { useEffect, useRef, useState } from 'react'
import { useTheme } from '../../lib/theme'
import { createLiquid, rgb01 } from './liquid'

/*
 * O número do dia num canvas WebGL líquido. O texto é pintado num canvas 2D (Anybody 900,
 * largura máxima) e vira textura; o cursor deixa ondas e uma lente com aberração cromática.
 * Sem WebGL, em reduced motion ou com o corpo 3D aberto (`live` falso): o mesmo número em DOM.
 * O canvas é decorativo (aria-hidden): o valor legível está no h1 de quem chama.
 */

const FONT = '"Anybody Variable", "Arial Narrow", sans-serif'
const scrambled = (s) => s.replace(/\d/g, () => String(Math.floor(Math.random() * 10)))

function drawNumber(ctx, w, h, text, bg, ink) {
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = ink
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  // a atribuição de ctx.font zera o fontStretch: o stretch vai sempre depois (150% = wdth no máximo)
  const setFont = (px) => {
    ctx.font = `900 ${px}px ${FONT}`
    if ('fontStretch' in ctx) ctx.fontStretch = 'extra-expanded'
  }
  let size = h * 1.1
  setFont(size)
  let m = ctx.measureText(text)
  const wFit = (w * 0.98) / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight || 1)
  const hFit = (h * 0.9) / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 1)
  size *= Math.min(1, wFit, hFit)
  setFont(size)
  m = ctx.measureText(text)
  const y = (h + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
  ctx.fillText(text, m.actualBoundingBoxLeft, y)
}

export default function LiquidNumber({ text, live }) {
  const canvas = useRef(null)
  const api = useRef(null)
  const shown = useRef(null)
  const [failed, setFailed] = useState(false)
  const theme = useTheme()
  const on = live && !failed

  // cria e libera o contexto junto com o canvas
  useEffect(() => {
    if (!on || !canvas.current) return undefined
    const L = createLiquid(canvas.current, { onLost: () => setFailed(true) })
    if (!L) { setFailed(true); return undefined }
    api.current = L
    shown.current = null
    return () => { L.dispose(); api.current = null }
  }, [on])

  // pinta (fontes carregadas, troca de tema, de número e de tamanho); trocar o número embaralha em 4 quadros
  useEffect(() => {
    const L = api.current, el = canvas.current
    if (!on || !L || !el) return undefined
    let alive = true, timer = 0
    const paint = (t) => {
      const cs = getComputedStyle(el)
      const bg = cs.getPropertyValue('--t4-bg').trim() || '#eceae4'
      const ink = cs.getPropertyValue('--t4-ink').trim() || '#0d0d0d'
      const klein = cs.getPropertyValue('--t4-klein').trim() || '#2337ff'
      L.paint((ctx, w, h) => drawNumber(ctx, w, h, t, bg, ink), rgb01(klein))
    }
    const start = () => {
      if (!alive) return
      if (shown.current == null || shown.current === text) { paint(text); shown.current = text; return }
      let i = 0
      const step = () => {
        if (!alive) return
        if (++i < 4) { paint(scrambled(text)); timer = setTimeout(step, 60) }
        else { paint(text); shown.current = text; L.drop(0.3, 0.55, 4) }
      }
      step()
    }
    const ready = document.fonts?.load ? document.fonts.load(`900 extra-expanded 100px ${FONT}`) : Promise.resolve()
    ready.catch(() => {}).then(start)
    const ro = new ResizeObserver(() => { if (shown.current) paint(shown.current) })
    ro.observe(el)
    return () => { alive = false; clearTimeout(timer); ro.disconnect() }
  }, [on, text, theme])

  return on
    ? <canvas ref={canvas} className="t4-liquid" aria-hidden="true" />
    : <p className="t4-big" aria-hidden="true" style={{ '--n': Math.max(2, text.length) }}>{text}</p>
}
