import { useEffect, useState } from 'react'
import { MUSCLES } from '../lib/muscles'
import { getMedia } from '../lib/storage'
import { safeUrl } from '../lib/media'
import { Icon, Modal, inArtifact } from './ui'

/* ------- mini silhueta com músculos destacados (imagem automática) ------- */
const FRONT = {
  shoulders: [[13, 21, 4, 4], [37, 21, 4, 4]],
  chest: [[20, 24, 5.5, 3.6], [30, 24, 5.5, 3.6]],
  biceps: [[11, 30, 2.6, 5], [39, 30, 2.6, 5]],
  forearms: [[9, 40, 2.4, 5], [41, 40, 2.4, 5]],
  abs: [[25, 33, 4.2, 7]],
  obliques: [[19, 34, 2, 5], [31, 34, 2, 5]],
  quads: [[20, 55, 4.2, 9], [30, 55, 4.2, 9]],
  adductors: [[23.5, 52, 1.6, 5], [26.5, 52, 1.6, 5]],
  calves: [[20, 74, 2.6, 6], [30, 74, 2.6, 6]],
}
const BACK = {
  traps: [[25, 19, 7, 3.2]],
  shoulders: [[13, 21, 4, 4], [37, 21, 4, 4]],
  lats: [[19.5, 29, 4, 6.5], [30.5, 29, 4, 6.5]],
  triceps: [[11, 30, 2.6, 5], [39, 30, 2.6, 5]],
  forearms: [[9, 40, 2.4, 5], [41, 40, 2.4, 5]],
  lowerback: [[25, 37, 4.2, 3.6]],
  glutes: [[21, 45, 4.4, 4], [29, 45, 4.4, 4]],
  hamstrings: [[20, 56, 4, 8.5], [30, 56, 4, 8.5]],
  calves: [[20, 72, 3, 6.5], [30, 72, 3, 6.5]],
}
function Figure({ map, on, x }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <circle cx="25" cy="9" r="5.5" className="fig" />
      <path className="fig" d="M14 18h22l4 13 3 14-3 1-4-13-2 8 1 14-1 22h-5l-2-19-1 19h-5l-1-22 1-14-2-8-4 13-3-1 3-14z" />
      {Object.entries(map).map(([k, arr]) => arr.map(([cx, cy, rx, ry], i) => <ellipse key={k + i} cx={cx} cy={cy} rx={rx} ry={ry} className={on.includes(k) ? 'mus on' : 'mus'} />))}
    </g>
  )
}
export function MuscleThumb({ muscles = [] }) {
  return (
    <svg viewBox="0 0 100 86" className="muscle-thumb">
      <Figure map={FRONT} on={muscles} x={0} />
      <Figure map={BACK} on={muscles} x={50} />
    </svg>
  )
}

export function youtubeId(url = '') {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)
  return m ? m[1] : null
}
const vimeoId = (url = '') => url.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1]

export function ExerciseThumb({ ex, onClick }) {
  const [broken, setBroken] = useState(false)
  const yt = ex.video?.kind === 'url' ? youtubeId(ex.video.url) : null
  const src = ex.image && (ex.image.startsWith('data:image/') || safeUrl(ex.image)) ? ex.image : yt ? `https://img.youtube.com/vi/${yt}/mqdefault.jpg` : null
  return (
    <button className="ex-thumb" onClick={onClick} title={ex.video ? 'Ver tutorial' : 'Sem vídeo — edite para adicionar'}>
      {src && !broken ? <img src={src} alt="" onError={() => setBroken(true)} /> : <MuscleThumb muscles={ex.muscles} />}
      {ex.video && <span className="ex-play"><Icon name="play" size={12} /></span>}
    </button>
  )
}

export function VideoModal({ ex, onClose }) {
  const [blobUrl, setBlobUrl] = useState(null)
  useEffect(() => {
    let url
    if (ex?.video?.kind === 'file') {
      getMedia(ex.video.fileId).then((b) => { if (b) { url = URL.createObjectURL(b); setBlobUrl(url) } })
    }
    return () => { if (url) URL.revokeObjectURL(url); setBlobUrl(null) }
  }, [ex])
  if (!ex) return null
  const v = ex.video
  let player = null
  if (v?.kind === 'url') {
    const yt = youtubeId(v.url), vm = vimeoId(v.url), u = safeUrl(v.url)
    const ext = inArtifact()
    const thumb = yt ? <MuscleThumb muscles={ex.muscles} /> : null
    if ((yt || vm) && ext) player = (
      <a className="video-ext" href={v.url} target="_blank" rel="noreferrer">
        <div className="video-ext-bg">{thumb}</div>
        <span className="video-ext-btn"><Icon name="play" size={28} /></span>
        <b>Assistir tutorial no {yt ? 'YouTube' : 'Vimeo'} ↗</b>
        <small>Vídeos de outros sites abrem numa nova aba. Para tocar aqui dentro, envie o arquivo baixado.</small>
      </a>
    )
    else if (yt) player = <iframe src={`https://www.youtube.com/embed/${yt}?autoplay=1&rel=0`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen title={ex.name} />
    else if (vm) player = <iframe src={`https://player.vimeo.com/video/${vm}?autoplay=1`} allow="autoplay; fullscreen" allowFullScreen title={ex.name} />
    else if (u) player = <video src={u} controls autoPlay playsInline />
  } else if (v?.kind === 'file') {
    player = blobUrl ? <video src={blobUrl} controls autoPlay playsInline /> : <div className="video-empty">Vídeo não encontrado neste navegador.<br />Vídeos enviados ficam salvos só no dispositivo em que foram adicionados.</div>
  }
  return (
    <Modal open onClose={onClose} title={ex.name} wide>
      <div className="video-wrap">{player || <div className="video-empty">Nenhum vídeo cadastrado para este exercício.<br />Edite o exercício para colar um link (YouTube, Vimeo, .mp4) ou enviar um arquivo.</div>}</div>
      <div className="video-meta">
        <span className="pill">{ex.sets} × {ex.reps}</span>
        {ex.machine && <span className="pill ghost">{ex.machine}</span>}
        {ex.muscles?.map((m) => <span key={m} className="pill ghost">{MUSCLES[m]?.label}</span>)}
        {v?.kind === 'url' && safeUrl(v.url) && <a className="pill link" href={v.url} target="_blank" rel="noreferrer">Abrir original ↗</a>}
      </div>
      {ex.notes && <p className="muted" style={{ marginTop: 12 }}>{ex.notes}</p>}
    </Modal>
  )
}
