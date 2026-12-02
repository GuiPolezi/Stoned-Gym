/*
 * Traçado do percurso do mês: a mesma trilha procedural do RunRoute atual (curvas de Bézier com
 * semente pelo mês), em qualquer proporção — o mesmo mês desenha sempre o mesmo caminho.
 */
function rng(seed) {
  let s = seed % 2147483647
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

export function routePath(y, m, W = 1000, H = 190, n = 9) {
  const r = rng(y * 100 + m + 7)
  const pts = []
  for (let i = 0; i <= n; i++) pts.push([40 + (i / n) * (W - 80), H / 2 + (r() - 0.5) * (H - 70) * (i === 0 || i === n ? 0.3 : 1)])
  let p = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]
    const cx = (x0 + x1) / 2
    p += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`
  }
  return p
}
