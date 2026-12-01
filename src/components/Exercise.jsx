import { useEffect, useState } from 'react'
import { MUSCLES, MUSCLE_KEYS, detectMuscles } from '../lib/muscles'
import { getMedia, putMedia, uid } from '../lib/storage'
import { Field, Icon, Modal, inArtifact, notify } from './ui'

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
const safeUrl = (u) => (typeof u === 'string' && /^https:\/\//i.test(u) ? u : null)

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

function resizeImage(file, max = 360) {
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

export function ExerciseForm({ initial, onSave, onClose }) {
  const [f, setF] = useState(() => initial || { id: uid(), name: '', sets: 3, reps: '10-12', machine: '', muscles: [], image: '', video: null, notes: '' })
  const [auto, setAuto] = useState(!initial)
  const [videoMode, setVideoMode] = useState(initial?.video?.kind || 'url')
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

  const onName = (name) => {
    setF((p) => ({ ...p, name, muscles: auto ? detectMuscles(name) : p.muscles }))
  }
  const toggleMuscle = (m) => {
    setAuto(false)
    setF((p) => ({ ...p, muscles: p.muscles.includes(m) ? p.muscles.filter((x) => x !== m) : [...p.muscles, m] }))
  }
  const onImage = async (e) => {
    const file = e.target.files?.[0]
    if (file) set('image', await resizeImage(file))
  }
  const onVideoFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true)
    const id = 'v_' + uid()
    try {
      await putMedia(id, file)
      set('video', { kind: 'file', fileId: id, name: file.name })
    } catch {
      notify('Não foi possível salvar o vídeo neste navegador.')
    }
    setBusy(false)
  }

  return (
    <Modal open onClose={onClose} title={initial ? 'Editar exercício' : 'Novo exercício'}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); if (f.name.trim()) onSave({ ...f, name: f.name.trim() }) }}>
        <Field label="Nome do exercício" span={2}>
          <input autoFocus value={f.name} onChange={(e) => onName(e.target.value)} placeholder="Ex.: Agachamento livre" required />
        </Field>
        <Field label="Séries"><input type="number" min="1" max="20" value={f.sets} onChange={(e) => set('sets', e.target.value)} /></Field>
        <Field label="Repetições" hint="Ex.: 10-12, 6-8, 45s"><input value={f.reps} onChange={(e) => set('reps', e.target.value)} /></Field>
        <Field label="Máquina / equipamento (opcional)" span={2}><input value={f.machine} onChange={(e) => set('machine', e.target.value)} placeholder="Ex.: Leg press 45°, polia alta…" /></Field>
        <Field label={`Músculos trabalhados ${auto ? '· detectados automaticamente' : ''}`} span={2}>
          <div className="chips">
            {MUSCLE_KEYS.map((m) => (
              <button type="button" key={m} className={'chip' + (f.muscles.includes(m) ? ' on' : '')} onClick={() => toggleMuscle(m)}>{MUSCLES[m].label}</button>
            ))}
          </div>
        </Field>
        <Field label="Imagem (opcional)" span={2} hint="Sem imagem, mostramos a thumb do YouTube ou um mapa dos músculos.">
          <div className="media-row">
            <div className="media-prev">{f.image ? <img src={f.image} alt="" /> : <MuscleThumb muscles={f.muscles} />}</div>
            <div className="media-actions">
              <input placeholder="Colar URL https://…" value={f.image.startsWith('data:') ? '' : f.image} onChange={(e) => set('image', e.target.value)} />
              <div className="row gap">
                <label className="btn ghost sm"><Icon name="upload" size={14} /> Enviar imagem<input type="file" accept="image/*" hidden onChange={onImage} /></label>
                {f.image && <button type="button" className="btn ghost sm" onClick={() => set('image', '')}>Remover</button>}
              </div>
            </div>
          </div>
        </Field>
        <Field label="Vídeo tutorial (opcional)" span={2}>
          <div className="seg small">
            <button type="button" className={videoMode === 'url' ? 'on' : ''} onClick={() => setVideoMode('url')}>Link</button>
            <button type="button" className={videoMode === 'file' ? 'on' : ''} onClick={() => setVideoMode('file')}>Arquivo baixado</button>
          </div>
          {videoMode === 'url' ? (
            <input style={{ marginTop: 8 }} placeholder="https://youtube.com/… · vimeo · .mp4" value={f.video?.kind === 'url' ? f.video.url : ''} onChange={(e) => set('video', e.target.value ? { kind: 'url', url: e.target.value.trim() } : null)} />
          ) : (
            <div className="row gap" style={{ marginTop: 8 }}>
              <label className="btn ghost sm"><Icon name="upload" size={14} /> {busy ? 'Salvando…' : 'Escolher vídeo'}<input type="file" accept="video/*" hidden onChange={onVideoFile} /></label>
              {f.video?.kind === 'file' && <span className="muted small">{f.video.name} ✓ (salvo neste dispositivo)</span>}
            </div>
          )}
        </Field>
        <Field label="Observações" span={2}><textarea rows="2" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Cadência, descanso, dicas…" /></Field>
        <div className="form-actions" style={{ gridColumn: 'span 2' }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={busy}>Salvar exercício</button>
        </div>
      </form>
    </Modal>
  )
}
