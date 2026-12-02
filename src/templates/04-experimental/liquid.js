/*
 * Shader líquido do T04 (adaptado do "pura-liquid-hero" da motion-pages): WebGL puro, sem three.
 * Uma textura-fonte (canvas 2D pintado por quem chama) é distorcida por ondas que o ponteiro
 * deixa e por uma lente que segue o cursor, com aberração cromática.
 *
 * Desempenho: só desenha quando há algo mexendo (onda viva ou lente ativa) — parado, o quadro
 * fica congelado e a GPU descansa. DPR ≤ 2. `dispose()` libera tudo e perde o contexto de
 * propósito, para o corpo 3D (outro contexto) nunca dividir a GPU com ele.
 */

const MAXR = 16
const DPR_MAX = 2

const VS = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*.5+.5;vUv.y=1.-vUv.y;gl_Position=vec4(p,0.,1.);}'
const FS = `precision mediump float;
varying vec2 vUv;
uniform sampler2D tex;
uniform vec2 res;
uniform vec2 mouse;
uniform float lens;
uniform vec3 tint;
uniform vec3 ripples[${MAXR}];
void main(){
  vec2 uv=vUv;
  float aspect=res.x/res.y;
  vec2 auv=vec2(uv.x*aspect,uv.y);
  vec2 disp=vec2(0.);
  float crest=0.;
  for(int i=0;i<${MAXR};i++){
    vec3 r=ripples[i];
    if(r.z<0.)continue;
    vec2 d=auv-vec2(r.x*aspect,r.y);
    float len=length(d)+1e-4;
    float band=len-r.z*.34;
    float w=sin(band*44.)*exp(-band*band*260.)*exp(-r.z*1.6);
    disp+=d/len*w*.016;
    crest+=w;
  }
  vec2 md=auv-vec2(mouse.x*aspect,mouse.y);
  float ml=length(md);
  float R=.18;
  float inl=smoothstep(R,0.,ml)*lens;
  disp+=normalize(md+1e-4)*(-inl*inl)*.06;
  vec3 col;
  col.r=texture2D(tex,uv+disp*1.7).r;
  col.g=texture2D(tex,uv+disp).g;
  col.b=texture2D(tex,uv+disp*.35).b;
  col=mix(col,tint,clamp(crest,0.,1.)*.22);
  float rim=smoothstep(.01,0.,abs(ml-R))*lens;
  col=mix(col,tint,rim*.6);
  gl_FragColor=vec4(col,1.);
}`

/**
 * createLiquid(canvas, { onLost }) → null (sem WebGL) ou
 * { paint(draw), drop(x, y, n), dispose() }.
 * draw(ctx, w, h) pinta a fonte em pixels do aparelho; x/y em 0..1.
 */
export function createLiquid(canvas, { onLost } = {}) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false })
  if (!gl) return null

  const sh = (type, src) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    return s
  }
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS)
  const prog = gl.createProgram()
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return null
  }
  gl.useProgram(prog)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const locP = gl.getAttribLocation(prog, 'p')
  gl.enableVertexAttribArray(locP)
  gl.vertexAttribPointer(locP, 2, gl.FLOAT, false, 0, 0)
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const U = (n) => gl.getUniformLocation(prog, n)
  const uRes = U('res'), uMouse = U('mouse'), uLens = U('lens'), uTint = U('tint'), uRip = U('ripples')

  const src = document.createElement('canvas')
  const sctx = src.getContext('2d')
  const rip = new Float32Array(MAXR * 3).fill(-1)
  const mouse = { x: 0.5, y: 0.5 }
  let head = 0, lastSpawn = 0, lens = 0, lensTo = 0, raf = 0, last = 0, lost = false, tint = [0, 0, 0]

  const spawn = (x, y) => {
    rip[head * 3] = x; rip[head * 3 + 1] = y; rip[head * 3 + 2] = 0
    head = (head + 1) % MAXR
  }
  const alive = () => { for (let i = 0; i < MAXR; i++) if (rip[i * 3 + 2] >= 0) return true; return false }

  const render = () => {
    gl.uniform2f(uRes, canvas.width, canvas.height)
    gl.uniform2f(uMouse, mouse.x, mouse.y)
    gl.uniform1f(uLens, lens)
    gl.uniform3f(uTint, tint[0], tint[1], tint[2])
    gl.uniform3fv(uRip, rip)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const frame = (now) => {
    raf = 0
    if (lost) return
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60)
    last = now
    for (let i = 0; i < MAXR; i++) {
      const k = i * 3 + 2
      if (rip[k] >= 0) { rip[k] += dt; if (rip[k] > 3) rip[k] = -1 }
    }
    lens += (lensTo - lens) * Math.min(1, dt * 10)
    if (Math.abs(lensTo - lens) < 0.01) lens = lensTo
    render()
    if (alive() || lens !== lensTo) raf = requestAnimationFrame(frame)
    else last = 0
  }
  const kick = () => { if (!raf && !lost) raf = requestAnimationFrame(frame) }

  const size = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_MAX)
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr))
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    if (src.width !== w || src.height !== h) { src.width = w; src.height = h }
    gl.viewport(0, 0, w, h)
    return { w, h, dpr }
  }

  const pos = (e) => {
    const r = canvas.getBoundingClientRect()
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
  }
  const onMove = (e) => {
    const p = pos(e)
    mouse.x = p.x; mouse.y = p.y
    if (e.pointerType === 'mouse') lensTo = 1
    const now = performance.now()
    if (now - lastSpawn > 70) { spawn(p.x, p.y); lastSpawn = now }
    kick()
  }
  const onDown = (e) => {
    const p = pos(e)
    for (let k = 0; k < 3; k++) spawn(p.x + (Math.random() - 0.5) * 0.02, p.y + (Math.random() - 0.5) * 0.02)
    kick()
  }
  const onLeave = () => { lensTo = 0; kick() }
  const onLostCtx = (e) => { e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0; onLost?.() }
  canvas.addEventListener('pointermove', onMove, { passive: true })
  canvas.addEventListener('pointerdown', onDown, { passive: true })
  canvas.addEventListener('pointerleave', onLeave, { passive: true })
  canvas.addEventListener('webglcontextlost', onLostCtx)

  return {
    /** Repinta a fonte (tamanho atual do canvas) e desenha um quadro. tintRgb = cor do brilho (0..1). */
    paint(draw, tintRgb) {
      if (lost) return
      const { w, h, dpr } = size()
      sctx.setTransform(1, 0, 0, 1, 0, 0)
      draw(sctx, w, h, dpr)
      if (tintRgb) tint = tintRgb
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src)
      render()
    },
    /** Joga n ondas em (x, y) — a troca de número "cai na água". */
    drop(x = 0.5, y = 0.5, n = 3) {
      for (let k = 0; k < n; k++) spawn(x + (Math.random() - 0.5) * 0.04, y + (Math.random() - 0.5) * 0.04)
      kick()
    },
    dispose() {
      cancelAnimationFrame(raf)
      raf = 0
      lost = true
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('webglcontextlost', onLostCtx)
      gl.deleteTexture(tex)
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      src.width = src.height = 0
    },
  }
}

/** '#2337ff' → [r, g, b] em 0..1 */
export const rgb01 = (hex) => {
  const h = hex.trim().replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16)
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]
}
