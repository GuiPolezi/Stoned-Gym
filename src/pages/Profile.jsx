import { useState } from 'react'
import { useStore } from '../store'
import { Field, Icon, Stat, ThemeToggle, ask, inArtifact, notify, useReveal } from '../components/ui'
import { ACTIVITY, GOALS, bmi, bmiLabel, bmr, bodyFatNavy, calorieTarget, fmt, hrMax, hrZones, parseDuration, tdee, vdot, vo2Class, vo2Cooper, vo2Uth } from '../lib/calc'
import { ymd } from '../lib/dates'

const SOURCES = [
  ['Mifflin-St Jeor (TMB)', 'https://pubmed.ncbi.nlm.nih.gov/23631843/'],
  ['Fórmula da Marinha dos EUA (% gordura)', 'https://apps.dtic.mil/sti/pdfs/ADA143890.pdf'],
  ['Tanaka et al., 2001 — FC máx = 208 − 0,7 × idade', 'https://pubmed.ncbi.nlm.nih.gov/11153730/'],
  ['Uth et al., 2004 — VO₂máx pela razão FCmáx/FCrep', 'https://www.thieme-connect.com/products/ejournals/html/10.1055/s-2005-837443'],
  ['Equações metabólicas do ACSM (corrida)', 'https://pacompendium.com/unite-conversions'],
  ['Compêndio de Atividades Físicas 2024 (METs)', 'https://pacompendium.com/conditioning-exercise'],
]

export default function Profile({ onboarding, onDone }) {
  const { data, update, replaceData, logout, user } = useStore()
  const [p, setP] = useState(data.profile)
  const [saved, setSaved] = useState(false)
  const ref = useReveal([])
  const set = (k, v) => { setP((x) => ({ ...x, [k]: v })); setSaved(false) }
  const num = (k, props = {}) => <input type="number" step="any" inputMode="decimal" value={p[k] ?? ''} onChange={(e) => set(k, e.target.value)} {...props} />

  const ready = p.name && p.age && p.weight && p.height
  const save = (e) => {
    e?.preventDefault()
    update((d) => {
      const w = +p.weight
      if (w && +d.profile.weight !== w) {
        d.weights = (d.weights || []).filter((x) => x.date !== ymd(new Date()))
        d.weights.push({ date: ymd(new Date()), weight: w })
      } else if (w && !(d.weights || []).length) d.weights = [{ date: ymd(new Date()), weight: w }]
      d.profile = { ...p }
    })
    setSaved(true)
    if (onboarding && ready) onDone?.()
  }

  const bf = bodyFatNavy(p)
  const b = bmr(p)
  const zones = hrZones(p)
  const fiveK = parseDuration(p.best5k)
  const vo2s = [
    ['Razão de FC (Uth)', vo2Uth(p)],
    ['Teste de Cooper', vo2Cooper(p)],
    ['Melhor 5 km (VDOT)', fiveK ? vdot(5, fiveK) : null],
  ].filter(([, v]) => v)
  const vo2 = vo2s.length ? vo2s.reduce((a, [, v]) => a + v, 0) / vo2s.length : null
  const w = +p.weight

  const exportJson = async () => {
    if (inArtifact()) {
      try {
        await navigator.clipboard.writeText(JSON.stringify(data))
        notify('Backup copiado! Cole num arquivo .json (ou nas suas notas) para guardar.', 'Backup')
      } catch { notify('Não foi possível copiar. Tente de novo.') }
      return
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `stoned-gym-${user}-${ymd(new Date())}.json`
    a.click()
  }
  const importJson = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    file.text().then((txt) => {
      try {
        const d = JSON.parse(txt)
        if (!d.gym || !d.run || !d.logs) throw new Error()
        ask('Substituir todos os seus dados por este backup?', { ok: 'Substituir' }).then((ok) => { if (ok) { replaceData(d); setP(d.profile) } })
      } catch { notify('Arquivo inválido.') }
    })
  }

  return (
    <div className="page profile" ref={ref}>
      <header className="page-head reveal">
        <div>
          <span className="eyebrow">{onboarding ? 'Primeiro passo' : 'Perfil'}</span>
          <h1>{onboarding ? 'Conte um pouco sobre você' : 'Seus dados'}</h1>
          <p className="muted">Só nome, idade, peso e altura são obrigatórios. Cada campo extra deixa calorias, VO₂máx e zonas de treino mais precisos.</p>
        </div>
        <ThemeToggle label />
      </header>

      <div className="profile-grid">
        <form className="panel reveal" onSubmit={save}>
          <h3 className="form-sec">Básico</h3>
          <div className="form-grid">
            <Field label="Nome *" span={2}><input value={p.name} onChange={(e) => set('name', e.target.value)} required /></Field>
            <Field label="Sexo biológico *" hint="Usado nas fórmulas de metabolismo e % de gordura">
              <div className="seg full"><button type="button" className={p.sex === 'm' ? 'on' : ''} onClick={() => set('sex', 'm')}>Masculino</button><button type="button" className={p.sex === 'f' ? 'on' : ''} onClick={() => set('sex', 'f')}>Feminino</button></div>
            </Field>
            <Field label="Idade *">{num('age', { min: 12, max: 100, required: true })}</Field>
            <Field label="Peso (kg) *">{num('weight', { min: 25, max: 300, required: true })}</Field>
            <Field label="Altura (cm) *">{num('height', { min: 100, max: 240, required: true })}</Field>
          </div>

          <h3 className="form-sec">Coração <em>melhora VO₂máx e zonas</em></h3>
          <div className="form-grid">
            <Field label="FC de repouso (bpm)" hint="Meça ao acordar, ainda deitado">{num('restHR', { min: 30, max: 120 })}</Field>
            <Field label="FC máxima medida (bpm)" hint="Se não souber, usamos 208 − 0,7 × idade">{num('maxHR', { min: 120, max: 230 })}</Field>
          </div>

          <h3 className="form-sec">Medidas <em>estimam % de gordura</em></h3>
          <div className="form-grid three">
            <Field label="Pescoço (cm)" hint="Logo abaixo do pomo de adão">{num('neck')}</Field>
            <Field label="Cintura (cm)" hint="Na altura do umbigo">{num('waist')}</Field>
            <Field label={`Quadril (cm)${p.sex === 'f' ? '' : ' — só mulheres'}`} hint="Parte mais larga dos glúteos">{num('hip', { disabled: p.sex !== 'f' })}</Field>
          </div>

          <h3 className="form-sec">Rotina & objetivo</h3>
          <div className="form-grid">
            <Field label="Nível de atividade"><select value={p.activity} onChange={(e) => set('activity', +e.target.value)}>{ACTIVITY.map((a) => <option key={a.v} value={a.v}>{a.l}</option>)}</select></Field>
            <Field label="Objetivo"><select value={p.goal} onChange={(e) => set('goal', e.target.value)}>{GOALS.map((g) => <option key={g.v} value={g.v}>{g.l}</option>)}</select></Field>
            <Field label="Experiência na musculação"><select value={p.experience} onChange={(e) => set('experience', e.target.value)}><option value="ini">Iniciante (&lt; 1 ano)</option><option value="inter">Intermediário (1–3 anos)</option><option value="adv">Avançado (3+ anos)</option></select></Field>
            <Field label="Sono médio (h/noite)">{num('sleep', { min: 3, max: 12 })}</Field>
          </div>

          <h3 className="form-sec">Testes de corrida <em>opcionais</em></h3>
          <div className="form-grid">
            <Field label="Teste de Cooper — metros em 12 min">{num('cooper', { min: 500, max: 5000 })}</Field>
            <Field label="Melhor tempo nos 5 km" hint="mm:ss"><input value={p.best5k || ''} onChange={(e) => set('best5k', e.target.value)} placeholder="27:30" /></Field>
          </div>

          <div className="form-actions">
            {saved && <span className="saved"><Icon name="check" size={16} /> Salvo</span>}
            <button className="btn primary big" disabled={onboarding && !ready}>{onboarding ? 'Salvar e entrar' : 'Salvar perfil'}</button>
          </div>
        </form>

        <aside className="profile-side">
          <div className="panel reveal">
            <h3>Seus números</h3>
            <div className="stats-grid two">
              <Stat label="IMC" value={bmi(p)} decimals={1} hint={bmiLabel(bmi(p))} />
              <Stat label="% gordura" value={bf} decimals={1} suffix="%" hint={bf ? `massa magra ${fmt(w * (1 - bf / 100), 1)} kg` : 'preencha pescoço e cintura'} accent="var(--amber)" />
              <Stat label="Metabolismo basal" value={b?.value} suffix=" kcal" hint={b?.method} accent="var(--cyan)" />
              <Stat label="Gasto diário" value={tdee(p)} suffix=" kcal" hint="TMB × nível de atividade" />
              <Stat label="Meta calórica" value={calorieTarget(p)} suffix=" kcal" hint={GOALS.find((g) => g.v === p.goal)?.l} accent="var(--lime)" />
              <Stat label="Proteína" value={w ? w * 1.6 : null} suffix={w ? `–${Math.round(w * 2.2)} g` : ''} hint="1,6–2,2 g/kg/dia" />
              <Stat label="Água" value={w ? w * 35 / 1000 : null} decimals={1} suffix=" L" hint="~35 ml/kg/dia" />
              <Stat label="VO₂máx" value={vo2} decimals={1} hint={vo2 ? `${vo2Class(vo2, p.sex)} · média de ${vo2s.length} método(s)` : 'informe FC de repouso ou um teste'} accent="var(--violet)" />
            </div>
          </div>
          <div className="panel reveal">
            <h3>Zonas de frequência cardíaca</h3>
            <p className="muted small">FC máx {hrMax(p) ?? '—'} bpm {p.restHR ? '· método Karvonen (com FC de repouso)' : '· % da FC máx'}</p>
            <div className="zones">
              {zones.map((z) => (
                <div key={z.z} className={'zone z' + z.z}><b>Z{z.z}</b><span>{z.name}</span><em>{z.lo}–{z.hi} bpm</em></div>
              ))}
            </div>
          </div>
          {data.weights?.length > 1 && (
            <div className="panel reveal">
              <h3>Histórico de peso</h3>
              <WeightLine pts={data.weights} />
            </div>
          )}
          <div className="panel reveal">
            <h3>Como calculamos</h3>
            <ul className="sources">{SOURCES.map(([l, u]) => <li key={u}><a href={u} target="_blank" rel="noreferrer">{l} ↗</a></li>)}</ul>
            <p className="muted tiny">Todos os valores são estimativas para acompanhamento — não substituem avaliação médica ou teste ergoespirométrico.</p>
            {/* atribuição exigida pela CC BY-SA 4.0 (detalhes em public/models/ATTRIBUTION.md) */}
            <p className="muted tiny credits">
              Corpo 3D: modelo derivado do{' '}
              <a href="https://github.com/LluisV/Z-Anatomy" target="_blank" rel="noreferrer">Z-Anatomy ↗</a>{' '}
              (Gauthier Kervyn, Marcin Zielinski, Lluís Vinent), baseado no{' '}
              <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/" target="_blank" rel="noreferrer">BodyParts3D ↗</a>{' '}
              © The Database Center for Life Science. Licença{' '}
              <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0 ↗</a>.
              Modificado: seleção dos músculos, simplificação da malha, conversão para glTF e deformação para o corpo feminino.
            </p>
          </div>
          {!onboarding && (
            <div className="panel reveal">
              <h3>Dados</h3>
              <div className="row gap wrap">
                <button className="btn ghost sm" onClick={exportJson}><Icon name="download" size={14} /> {inArtifact() ? 'Copiar backup' : 'Exportar backup'}</button>
                <label className="btn ghost sm"><Icon name="upload" size={14} /> Importar backup<input type="file" accept="application/json" hidden onChange={importJson} /></label>
                <button className="btn ghost sm danger" onClick={logout}><Icon name="logout" size={14} /> Sair</button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

function WeightLine({ pts }) {
  const W = 300, H = 90
  const ws = pts.map((p) => p.weight)
  const lo = Math.min(...ws) - 1, hi = Math.max(...ws) + 1
  const xy = pts.map((p, i) => [10 + (i / (pts.length - 1)) * (W - 20), H - 10 - ((p.weight - lo) / (hi - lo)) * (H - 20)])
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="weight-line">
      <polyline points={xy.map((p) => p.join(',')).join(' ')} />
      {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3"><title>{pts[i].date}: {pts[i].weight} kg</title></circle>)}
      <text x="10" y="12">{fmt(ws[0], 1)} kg</text>
      <text x={W - 10} y="12" textAnchor="end">{fmt(ws[ws.length - 1], 1)} kg</text>
    </svg>
  )
}
