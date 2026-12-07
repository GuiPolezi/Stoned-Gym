import * as THREE from 'three'

/* ---------- shader raio-x (fresnel + linha de varredura + estrias de fibra) ---------- */
const VERT = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  vec4 wp = modelMatrix * vec4(position,1.0);
  vW = wp.xyz;
  vN = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`

// uPerp: direção perpendicular às fibras (eixo principal do músculo, calculado no pipeline).
// As estrias somem quando ficam mais finas que um pixel (fwidth), para não gerar moiré.
// uClip = (y, lado): na troca de modo, esconde o que está acima (lado -1) ou abaixo (+1) da
// linha de varredura; lado 0 = sem corte.
// uInk = 1: variante "tinta" para fundo claro (tema claro da Home). O brilho aditivo some sobre
// o branco; aqui o mesmo fresnel vira traço colorido translúcido com mistura normal (ver setInk).
const FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uPower; uniform float uBase; uniform float uIntensity;
uniform float uTime; uniform float uScanY; uniform float uPulse; uniform float uHover;
uniform vec3 uPerp; uniform float uFiber; uniform vec2 uClip; uniform float uInk;
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  if (uClip.y * (vW.y - uClip.x) < 0.0) discard;
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPower);
  float scan = smoothstep(0.05, 0.0, abs(vW.y - uScanY)) * 0.55;
  float pulse = 1.0 + uPulse * 0.45 * sin(uTime * 3.2);
  float a = (f + uBase + scan) * uIntensity * pulse * (1.0 + uHover * 0.8);
  if (uFiber > 0.0) {
    float s = dot(vW, uPerp) * 1100.0;
    float fade = clamp(1.0 - fwidth(s) / 2.5, 0.0, 1.0);
    a *= 1.0 - uFiber * fade * (0.5 + 0.5 * sin(s));
  }
  if (uInk > 0.5) gl_FragColor = vec4(uColor * 0.74, clamp(a * 1.5, 0.0, 0.9));
  else gl_FragColor = vec4(uColor * a, a);
}`

export function xray(color, { power = 2.2, base = 0.03, intensity = 0.6, pulse = 0, fiber = 0, perp = [1, 0, 0] } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uPower: { value: power },
      uBase: { value: base },
      uIntensity: { value: intensity },
      uTime: { value: 0 },
      uScanY: { value: 0 },
      uPulse: { value: pulse },
      uHover: { value: 0 },
      uPerp: { value: new THREE.Vector3(...perp) },
      uFiber: { value: fiber },
      uClip: { value: new THREE.Vector2(0, 0) },
      uInk: { value: 0 },
    },
  })
}

/** Liga/desliga a variante "tinta" (fundo claro) num material raio-x: troca o shader e a mistura. */
export function setInk(mat, on) {
  if (!mat?.uniforms?.uInk) return
  mat.uniforms.uInk.value = on ? 1 : 0
  mat.blending = on ? THREE.NormalBlending : THREE.AdditiveBlending
}

/** Perpendicular ao eixo das fibras, para as estrias correrem ao longo do músculo. */
export function perpOf(axis) {
  const a = new THREE.Vector3(...axis).normalize()
  const ref = Math.abs(a.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)
  return new THREE.Vector3().crossVectors(a, ref).normalize().toArray()
}
