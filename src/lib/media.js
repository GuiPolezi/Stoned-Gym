/** URL só é usada em src/href se for https:// (evita javascript:, http: e afins). */
export const safeUrl = (u) => (typeof u === 'string' && /^https:\/\//i.test(u) ? u : null)

/** Reduz a imagem enviada para no máximo `max` px no maior lado e devolve um dataURL JPEG. */
export function resizeImage(file, max = 360) {
  return new Promise((res, rej) => {
    const img = new Image()
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * s)
      c.height = Math.round(img.height * s)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      res(c.toDataURL('image/jpeg', 0.78))
      URL.revokeObjectURL(img.src)
    }
    img.onerror = rej
    img.src = URL.createObjectURL(file)
  })
}
