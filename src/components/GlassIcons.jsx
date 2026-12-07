// Ícones de "vidro" da tela de login (faixa de vidro em pages/Auth.jsx).
// Cada ícone é desenhado numa grade 24×24. Partes `fill` viram corpo de vidro (gradiente translúcido);
// as demais são traço. Uma segunda camada fina e clara, levemente deslocada, faz o reflexo da borda.

// folíolo pontudo saindo da base (bx, by), com comprimento `len`, meia-largura `w` e ângulo `deg` (0 = para cima)
function leaflet(bx, by, len, w, deg) {
  const a = (deg * Math.PI) / 180
  const tx = bx + len * Math.sin(a)
  const ty = by - len * Math.cos(a)
  const mx = (bx + tx) / 2
  const my = (by + ty) / 2
  const px = Math.cos(a) * w
  const py = Math.sin(a) * w
  const f = (n) => n.toFixed(2)
  return `M${f(bx)} ${f(by)}Q${f(mx + px)} ${f(my + py)} ${f(tx)} ${f(ty)}Q${f(mx - px)} ${f(my - py)} ${f(bx)} ${f(by)}Z`
}

// folha de cannabis: 7 folíolos em leque + talo
const LEAF = [[0, 13.5, 2.5], [34, 12, 2.2], [-34, 12, 2.2], [70, 9.4, 1.8], [-70, 9.4, 1.8], [108, 5.6, 1.3], [-108, 5.6, 1.3]]
  .map(([deg, len, w]) => leaflet(12, 17.5, len, w, deg)).join('')

// A ordem conta a história: da planta ao treino e de volta ao descanso.
export const GLASS_ICONS = [
  { key: 'leaf', label: 'Planta', parts: [{ d: LEAF, fill: true }, { d: 'M12 17.5V22' }] },
  { key: 'care', label: 'Cuidado · CBD', parts: [
    { d: 'M12 2.8C12 2.8 8.6 6.9 8.6 9.3A3.4 3.4 0 0 0 15.4 9.3C15.4 6.9 12 2.8 12 2.8Z', fill: true },
    { d: 'M2.8 15.2H5.6L9 13.9H13A1.35 1.35 0 0 1 13 16.6H10.2M13.4 16.4L18.1 14.1A1.45 1.45 0 0 1 19.8 16.4L14.6 20.6H6.4L2.8 20.6' },
  ] },
  { key: 'mind', label: 'Foco', parts: [
    { d: 'M15.6 21.2V18H17.9A1.3 1.3 0 0 0 19.2 16.7V14.2L20.8 13.6L19.2 10.4A7.4 7.4 0 0 0 4.8 10.6C4.8 13 5.8 14.8 7.4 16V21.2' },
    { d: 'M12 12.6A2.5 2.5 0 1 0 12 7.6A2.5 2.5 0 1 0 12 12.6Z', fill: true },
  ] },
  { key: 'strength', label: 'Força', parts: [
    { d: 'M5.4 6.8H8.1V17.2H5.4ZM15.9 6.8H18.6V17.2H15.9ZM2.4 9.4H5.4V14.6H2.4ZM18.6 9.4H21.6V14.6H18.6Z', fill: true },
    { d: 'M8.1 12H15.9' },
  ] },
  { key: 'run', label: 'Corrida', parts: [
    { d: 'M15 6.4A2 2 0 1 0 15 2.4A2 2 0 1 0 15 6.4Z', fill: true },
    { d: 'M13.4 8.2L10.9 13.3L14.4 15.8L13.4 21.2M11.9 10.3L8.4 11.4L6.6 14.2M13.4 8.2L16.4 11.2H19.8M10.9 13.3L8.4 17.2H4.6M1.8 8.6H4.6M1.2 12H3.4' },
  ] },
  { key: 'lift', label: 'Superação', parts: [
    { d: 'M2.6 2.6H4.7V7.4H2.6ZM19.3 2.6H21.4V7.4H19.3Z', fill: true },
    { d: 'M4.7 5H19.3M8.4 5L10.3 10.8M15.6 5L13.7 10.8M12 10.6V15.6M12 15.6L9 21.2M12 15.6L15 21.2' },
    { d: 'M12 9.6A1.7 1.7 0 1 0 12 6.2A1.7 1.7 0 1 0 12 9.6Z', fill: true },
  ] },
  { key: 'recover', label: 'Recuperação', parts: [
    { d: 'M12 7A2.1 2.1 0 1 0 12 2.8A2.1 2.1 0 1 0 12 7Z', fill: true },
    { d: 'M12 8.4V14M12 9.6C10 10.1 8.6 11.6 7.6 14.1L10.1 14.6M12 9.6C14 10.1 15.4 11.6 16.4 14.1L13.9 14.6' },
    { d: 'M4.2 18.6C6.7 16.6 9.3 16.1 12 16.1S17.3 16.6 19.8 18.6C17.3 20.1 14.7 20.6 12 20.6S6.7 20.1 4.2 18.6Z', fill: true },
  ] },
  { key: 'relax', label: 'Relax', parts: [
    { d: 'M2.8 17.6L15.2 12.1L16.5 14.7L4.1 20.2Z', fill: true },
    { d: 'M5.5 16.4L6.8 19M17.4 10.2C15.9 8.7 18.9 7.7 17.4 5.7M20.2 9.6C18.7 8.1 21.7 7.1 20.2 5.1' },
    { d: 'M16.9 14.3A1.15 1.15 0 1 0 16.9 12A1.15 1.15 0 1 0 16.9 14.3Z', fill: true },
  ] },
]

/** Gradientes compartilhados pelos ícones (um por página). Cores vêm dos tokens --gi-* (styles.css). */
export function GlassDefs() {
  const stop = (offset, v) => <stop offset={offset} style={{ stopColor: `var(${v})` }} />
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
      <defs>
        {/* userSpaceOnUse: traços retos (altura 0) somem com gradiente em objectBoundingBox */}
        <linearGradient id="sg-gi-body" gradientUnits="userSpaceOnUse" x1="0" y1="2" x2="0" y2="22">
          {stop(0, '--gi-top')}{stop(1, '--gi-bot')}
        </linearGradient>
        <linearGradient id="sg-gi-edge" gradientUnits="userSpaceOnUse" x1="0" y1="2" x2="0" y2="22">
          {stop(0, '--gi-edge-top')}{stop(1, '--gi-edge-bot')}
        </linearGradient>
      </defs>
    </svg>
  )
}

export function GlassIcon({ parts, size = 32 }) {
  return (
    <svg className="gi" width={size} height={size} viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g className="gi-body">
        {parts.map((p, i) => <path key={i} d={p.d} fill={p.fill ? 'url(#sg-gi-body)' : 'none'} stroke="url(#sg-gi-edge)" strokeWidth={p.fill ? 1 : 1.9} />)}
      </g>
      {/* reflexo: a mesma forma, fina e clara, deslocada para cima/esquerda */}
      <g className="gi-hi" transform="translate(-0.35 -0.45)">
        {parts.map((p, i) => <path key={i} d={p.d} stroke="var(--gi-hi)" strokeWidth={p.fill ? 0.45 : 0.6} />)}
      </g>
    </svg>
  )
}
