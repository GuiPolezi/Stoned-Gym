import { useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { MUSCLES, MUSCLE_KEYS, detectMuscles } from '../../lib/muscles'
import { GYM_MET, GYM_TYPES, fmt } from '../../lib/calc'
import { RECOVERY_H } from '../../lib/muscles'
import { putMedia, uid } from '../../lib/storage'
import { resizeImage, safeUrl } from '../../lib/media'
import { MuscleThumb, youtubeId } from '../Exercise'
import { Icon, Modal, notify } from '../ui'
import { PALETTE, reduced } from './shared'

/** Segmentado com pílula que desliza (receita do Perfil). */
function Seg({ value, onChange, options, label }) {
  const thumb = useRef(null)
  const placed = useRef(false)
  const idx = Math.max(0, options.findIndex((o) => o.v === value))
  useLayoutEffect(() => {
    const to = { xPercent: idx * 100 }
    if (!placed.current || reduced()) gsap.set(thumb.current, to)
    else gsap.to(thumb.current, { ...to, duration: 0.45, ease: 'expo.out' })
    placed.current = true
  }, [idx])
  return (
    <div className="pf-seg" role="radiogroup" aria-label={label} style={{ '--n': options.length }}>
      <span className="pf-seg-thumb" ref={thumb} aria-hidden="true" />
      {options.map((o) => (
        <button key={o.v} type="button" role="radio" aria-checked={o.v === value} className={o.v === value ? 'on' : ''} onClick={() => onChange(o.v)}>{o.l}</button>
      ))}
    </div>
  )
}

const blank = () => ({ id: uid(), name: '', sets: 3, reps: '10-12', machine: '', muscles: [], image: '', video: null, notes: '' })

/** Exercício (novo ou edição). `onSave(ex, again)`: again = "Salvar e adicionar outro". */
export function GymExerciseForm({ initial, dayLabel, onSave, onClose, onRemove }) {
  const [f, setF] = useState(() => ({ ...blank(), ...initial }))
  const [auto, setAuto] = useState(!initial)
  const [pick, setPick] = useState(false)
  const [err, setErr] = useState(false)
  const [videoMode, setVideoMode] = useState(initial?.video?.kind || 'url')
  const [busy, setBusy] = useState(false)
  const [imgBroken, setImgBroken] = useState(false)
  const pickRef = useRef(null)
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const bad = err && !f.name.trim()

  const onName = (name) => setF((p) => ({ ...p, name, muscles: auto ? detectMuscles(name) : p.muscles }))
  const toggleMuscle = (m) => {
    setAuto(false)
    setF((p) => ({ ...p, muscles: p.muscles.includes(m) ? p.muscles.filter((x) => x !== m) : [...p.muscles, m] }))
  }
  // "Editar músculos": a grade dos 15 abre por altura
  useLayoutEffect(() => {
    if (pick && pickRef.current && !reduced()) gsap.from(pickRef.current, { height: 0, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'height,opacity' })
  }, [pick])

  const onImage = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try { set('image', await resizeImage(file)); setImgBroken(false) } catch { notify('Não foi possível ler esta imagem.') }
  }
  const onVideoFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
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

  const submit = (again) => {
    if (!f.name.trim()) { setErr(true); document.getElementById('tr-f-name')?.focus(); return }
    if (busy) return
    onSave({ ...f, name: f.name.trim(), sets: Math.max(1, Math.min(20, Math.round(+f.sets) || 3)), reps: String(f.reps || '').trim(), machine: String(f.machine || '').trim() }, again)
  }

  const yt = f.video?.kind === 'url' ? youtubeId(f.video.url) : null
  const imgUrl = f.image && (f.image.startsWith('data:image/') || safeUrl(f.image)) ? f.image : null
  const prevSrc = imgUrl || (yt ? `https://img.youtube.com/vi/${yt}/mqdefault.jpg` : null)
  const imgTyped = f.image && !f.image.startsWith('data:')
  const urlTyped = f.video?.kind === 'url' ? f.video.url : ''

  return (
    <Modal open onClose={onClose} title={(initial ? 'Editar exercício' : 'Novo exercício') + (dayLabel ? ' · ' + dayLabel : '')}>
      <form className="tr-form" onSubmit={(e) => { e.preventDefault(); submit(false) }} noValidate>
        <div className="pf-fields">
          <div className={'pf-field pf-span' + (bad ? ' is-invalid' : '')}>
            <label className="pf-label" htmlFor="tr-f-name">Exercício <i className="pf-req-tag">obrigatório</i></label>
            <div className="pf-input"><input id="tr-f-name" autoFocus={!initial} value={f.name} onChange={(e) => onName(e.target.value)} placeholder="Ex.: Agachamento livre" enterKeyHint="next" autoComplete="off" aria-invalid={bad} /></div>
            {bad && <span className="pf-hint pf-err">Informe o nome do exercício</span>}
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="tr-f-sets">Séries</label>
            <div className="pf-input has-unit">
              <input id="tr-f-sets" type="text" inputMode="numeric" autoComplete="off" enterKeyHint="next" value={f.sets}
                onChange={(e) => set('sets', e.target.value.replace(/\D/g, '').slice(0, 2))} onBlur={() => set('sets', Math.max(1, Math.min(20, +f.sets || 3)))} />
              <span className="pf-unit" aria-hidden="true">séries</span>
            </div>
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="tr-f-reps">Repetições</label>
            <div className="pf-input"><input id="tr-f-reps" value={f.reps} onChange={(e) => set('reps', e.target.value.slice(0, 16))} placeholder="10-12" enterKeyHint="next" autoComplete="off" /></div>
            <span className="pf-hint">Texto livre: 10-12, 6-8, 45s</span>
          </div>
          <div className="pf-field pf-span">
            <label className="pf-label" htmlFor="tr-f-machine">Máquina / equipamento <span className="tr-opt">opcional</span></label>
            <div className="pf-input"><input id="tr-f-machine" value={f.machine} onChange={(e) => set('machine', e.target.value)} placeholder="Ex.: Leg press 45°, polia alta…" enterKeyHint="next" autoComplete="off" /></div>
          </div>

          <div className="pf-field pf-span">
            <span className="pf-label" id="tr-f-mus-l">Músculos trabalhados {auto && f.name.trim() && <span className="tr-auto"><Icon name="bolt" size={12} /> detectados pelo nome</span>}</span>
            <div className="tr-mus-sel" aria-labelledby="tr-f-mus-l">
              {pick ? <span className="tr-mus-none">Toque para marcar ou desmarcar:</span> : f.muscles.length
                ? f.muscles.map((m) => <span key={m} className="tr-mchip on"><Icon name="check" size={12} stroke={2.6} />{MUSCLES[m]?.label}</span>)
                : <span className="tr-mus-none">{f.name.trim() ? 'Nenhum detectado — escolha abaixo' : 'Digite o nome para detectar'}</span>}
              <button type="button" className="tr-mus-edit" onClick={() => setPick(!pick)} aria-expanded={pick} aria-controls="tr-f-mus">
                <Icon name={pick ? 'x' : 'edit'} size={14} /> {pick ? 'Fechar' : 'Editar músculos'}
              </button>
            </div>
            {pick && (
              <div className="tr-mus-grid" id="tr-f-mus" ref={pickRef} role="group" aria-label="Músculos">
                {MUSCLE_KEYS.map((m) => {
                  const on = f.muscles.includes(m)
                  return (
                    <button type="button" key={m} className={'tr-mchip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => toggleMuscle(m)}>
                      {on && <Icon name="check" size={12} stroke={2.6} />}{MUSCLES[m].label}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="pf-field pf-span">
            <span className="pf-label">Imagem <span className="tr-opt">opcional</span></span>
            <div className="tr-media">
              <div className="tr-media-prev ex-thumb" aria-hidden="true">
                {prevSrc && !imgBroken ? <img src={prevSrc} alt="" onError={() => setImgBroken(true)} /> : <MuscleThumb muscles={f.muscles} />}
              </div>
              <div className="tr-media-act">
                <div className="pf-input"><input aria-label="URL da imagem" value={imgTyped ? f.image : ''} onChange={(e) => { set('image', e.target.value.trim()); setImgBroken(false) }} placeholder="Colar URL https://…" inputMode="url" autoComplete="off" /></div>
                <div className="tr-media-row">
                  <label className="tr-file"><input type="file" accept="image/*" className="tr-vh" onChange={onImage} /><Icon name="upload" size={15} /> Enviar imagem</label>
                  {f.image && <button type="button" className="dt-link" onClick={() => set('image', '')}>Remover</button>}
                </div>
              </div>
            </div>
            <span className="pf-hint">{f.image && f.image.startsWith('data:') ? 'Imagem enviada (reduzida para 360 px).' : 'Sem imagem, mostramos a capa do YouTube ou o mapa dos músculos.'}</span>
          </div>

          <div className="pf-field pf-span">
            <span className="pf-label">Vídeo tutorial <span className="tr-opt">opcional</span></span>
            <Seg value={videoMode} onChange={setVideoMode} label="Origem do vídeo" options={[{ v: 'url', l: 'Link' }, { v: 'file', l: 'Arquivo baixado' }]} />
            {videoMode === 'url' ? (
              <>
                <div className="pf-input"><input aria-label="Link do vídeo" value={urlTyped} onChange={(e) => set('video', e.target.value ? { kind: 'url', url: e.target.value.trim() } : null)} placeholder="https://youtube.com/… · vimeo · .mp4" inputMode="url" autoComplete="off" /></div>
                {f.video?.kind === 'file' && <span className="pf-hint">Arquivo atual: {f.video.name}. Colar um link substitui o arquivo.</span>}
              </>
            ) : (
              <div className="tr-media-row">
                <label className={'tr-file' + (busy ? ' busy' : '')}><input type="file" accept="video/*" className="tr-vh" onChange={onVideoFile} disabled={busy} /><Icon name="upload" size={15} /> {busy ? 'Salvando…' : f.video?.kind === 'file' ? 'Trocar vídeo' : 'Escolher vídeo'}</label>
                {f.video?.kind === 'file' && <span className="tr-file-ok"><Icon name="check" size={14} stroke={2.4} /> {f.video.name}</span>}
              </div>
            )}
            {videoMode === 'file' && <span className="pf-hint">Fica salvo só neste dispositivo.</span>}
          </div>

          <div className="pf-field pf-span">
            <label className="pf-label" htmlFor="tr-f-notes">Observações</label>
            <textarea id="tr-f-notes" className="tr-ta" rows="2" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Cadência, descanso entre séries, dicas…" />
          </div>
        </div>

        <div className="dt-form-actions">
          {onRemove && <button type="button" className="dt-link danger" onClick={onRemove}><Icon name="trash" size={14} /> Excluir exercício</button>}
          <button type="button" className="dt-link dt-cancel" onClick={onClose}>Cancelar</button>
          {!initial && <button type="button" className="dt-link" onClick={() => submit(true)}>Salvar e adicionar outro</button>}
          <button type="submit" className="tbtn tr-save" disabled={busy}><Icon name="check" size={16} /> Salvar</button>
        </div>
      </form>
    </Modal>
  )
}

/** Bloco: nome, tipo (GYM_TYPES, com MET e recuperação) e cor da paleta. */
export function BlockForm({ initial, onSave, onClose, onRemove }) {
  const [f, setF] = useState(() => ({ name: initial?.name || '', type: initial?.type || 'Hipertrofia', color: initial?.color || PALETTE[0] }))
  const [err, setErr] = useState(false)
  const bad = err && !f.name.trim()
  return (
    <Modal open onClose={onClose} title={initial ? 'Editar bloco' : 'Novo bloco'}>
      <form className="tr-bform" noValidate onSubmit={(e) => { e.preventDefault(); if (!f.name.trim()) { setErr(true); document.getElementById('tr-b-name')?.focus(); return } onSave({ ...f, name: f.name.trim() }) }}>
        <div className="pf-fields">
          <div className={'pf-field pf-span' + (bad ? ' is-invalid' : '')}>
            <label className="pf-label" htmlFor="tr-b-name">Nome <i className="pf-req-tag">obrigatório</i></label>
            <div className="pf-input"><input id="tr-b-name" autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex.: Força — fase 2" autoComplete="off" aria-invalid={bad} /></div>
            {bad && <span className="pf-hint pf-err">Informe o nome do bloco</span>}
          </div>
          <div className="pf-field pf-span">
            <span className="pf-label" id="tr-b-type">Tipo de treino</span>
            <div className="tr-types" role="radiogroup" aria-labelledby="tr-b-type">
              {GYM_TYPES.map((t) => (
                <button key={t} type="button" role="radio" aria-checked={f.type === t} className={'pf-choice tr-type' + (f.type === t ? ' on' : '')} onClick={() => setF({ ...f, type: t })}>
                  <b>{t}</b><span>MET {fmt(GYM_MET[t], 1)} · recup. ~{RECOVERY_H[t]} h</span>
                </button>
              ))}
            </div>
            <span className="pf-hint">O tipo define as calorias estimadas e o tempo de recuperação no corpo 3D.</span>
          </div>
          <div className="pf-field pf-span">
            <span className="pf-label" id="tr-b-color">Cor</span>
            <div className="tr-swatches" role="radiogroup" aria-labelledby="tr-b-color">
              {PALETTE.map((c, i) => (
                <button type="button" key={c} role="radio" aria-checked={f.color === c} aria-label={'Cor ' + (i + 1)} className={'tr-sw' + (f.color === c ? ' on' : '')} style={{ '--sw': c }} onClick={() => setF({ ...f, color: c })}>
                  {f.color === c && <Icon name="check" size={16} stroke={2.8} />}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="tr-bprev" aria-hidden="true">
          <span className="tr-pill tr-c" style={{ '--c': f.color }}>{f.name.trim() || 'Nome do bloco'}</span>
          <span>{f.type} · MET {fmt(GYM_MET[f.type], 1)}</span>
        </div>
        <div className="dt-form-actions">
          {onRemove && <button type="button" className="dt-link danger" onClick={onRemove}><Icon name="trash" size={14} /> Excluir bloco</button>}
          <button type="button" className="dt-link dt-cancel" onClick={onClose}>Cancelar</button>
          <button type="submit" className="tbtn tr-save"><Icon name="check" size={16} /> Salvar</button>
        </div>
      </form>
    </Modal>
  )
}
