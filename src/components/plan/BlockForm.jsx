import { useState } from 'react'
import { GYM_MET, GYM_TYPES, fmt } from '../../lib/calc'
import { RECOVERY_H } from '../../lib/muscles'
import { Icon, Modal } from '../ui'
import { PALETTE, RUN_PHASES } from './shared'

/**
 * Bloco: nome, tipo e cor da paleta. Musculação: tipo em cartões (GYM_TYPES, com MET e recuperação).
 * Corrida: tipo em texto livre com sugestões de fase.
 */
export default function BlockForm({ area = 'gym', initial, onSave, onClose, onRemove }) {
  const gym = area === 'gym'
  const [f, setF] = useState(() => ({ name: initial?.name || '', type: initial?.type || (gym ? 'Hipertrofia' : 'Base'), color: initial?.color || PALETTE[0] }))
  const [err, setErr] = useState(false)
  const bad = err && !f.name.trim()
  const submit = (e) => {
    e.preventDefault()
    if (!f.name.trim()) { setErr(true); document.getElementById('tr-b-name')?.focus(); return }
    onSave({ ...f, name: f.name.trim(), type: gym ? f.type : f.type.trim() || 'Base' })
  }
  return (
    <Modal open onClose={onClose} title={initial ? 'Editar bloco' : 'Novo bloco'}>
      <form className={'tr-bform' + (gym ? '' : ' rn-bform')} noValidate onSubmit={submit}>
        <div className="pf-fields">
          <div className={'pf-field pf-span' + (bad ? ' is-invalid' : '')}>
            <label className="pf-label" htmlFor="tr-b-name">Nome <i className="pf-req-tag">obrigatório</i></label>
            <div className="pf-input"><input id="tr-b-name" autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={gym ? 'Ex.: Força — fase 2' : 'Ex.: Base aeróbica — 10 km'} autoComplete="off" aria-invalid={bad} /></div>
            {bad && <span className="pf-hint pf-err">Informe o nome do bloco</span>}
          </div>
          {gym ? (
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
          ) : (
            <div className="pf-field pf-span">
              <label className="pf-label" htmlFor="tr-b-type">Fase / tipo</label>
              <div className="pf-input"><input id="tr-b-type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value.slice(0, 40) })} placeholder="Base, Construção, Polimento…" autoComplete="off" /></div>
              <div className="tr-types" role="group" aria-label="Sugestões">
                {RUN_PHASES.map((p) => (
                  <button key={p.t} type="button" aria-pressed={f.type === p.t} className={'pf-choice tr-type' + (f.type === p.t ? ' on' : '')} onClick={() => setF({ ...f, type: p.t })}>
                    <b>{p.t}</b><span>{p.d}</span>
                  </button>
                ))}
              </div>
              <span className="pf-hint">Texto livre: só organiza o plano (as calorias vêm do tipo de cada corrida).</span>
            </div>
          )}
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
          {gym ? <span>{f.type} · MET {fmt(GYM_MET[f.type], 1)}</span> : <span>{f.type.trim() || 'Base'}</span>}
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
