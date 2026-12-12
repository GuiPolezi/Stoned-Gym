import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useStore } from '../store'
import { Icon, Kpi, Modal, Title, ask, inArtifact, notify } from '../components/ui'
import { ACTIVITY, GOALS, bmi, bmiLabel, bmr, bodyFatNavy, calorieTarget, fmt, hrMax, hrZones, parseDuration, tdee, vdot, vo2Class, vo2Cooper, vo2Uth } from '../lib/calc'
import { ymd } from '../lib/dates'
import { burst } from '../lib/burst'

gsap.registerPlugin(ScrollTrigger)

const SOURCES = [
  ['Mifflin-St Jeor (TMB)', 'https://pubmed.ncbi.nlm.nih.gov/23631843/'],
  ['Fórmula da Marinha dos EUA (% gordura)', 'https://apps.dtic.mil/sti/pdfs/ADA143890.pdf'],
  ['Tanaka et al., 2001 — FC máx = 208 − 0,7 × idade', 'https://pubmed.ncbi.nlm.nih.gov/11153730/'],
  ['Uth et al., 2004 — VO₂máx pela razão FCmáx/FCrep', 'https://www.thieme-connect.com/products/ejournals/html/10.1055/s-2005-837443'],
  ['Equações metabólicas do ACSM (corrida)', 'https://pacompendium.com/unite-conversions'],
  ['Compêndio de Atividades Físicas 2024 (METs)', 'https://pacompendium.com/conditioning-exercise'],
]

const EXPERIENCE = [
  { v: 'ini', l: 'Iniciante (< 1 ano)' },
  { v: 'inter', l: 'Intermediário (1–3 anos)' },
  { v: 'adv', l: 'Avançado (3+ anos)' },
]

/** Seções do formulário (uma por aba). `fields` decide progresso e avanço automático. */
const SECTIONS = [
  { key: 'basic', label: 'Básico', desc: 'O mínimo para calcular tudo', color: 'var(--text)', fields: () => ['name', 'sex', 'age', 'weight', 'height'] },
  { key: 'heart', label: 'Coração', desc: 'Melhora o VO₂máx e as zonas de treino', color: 'var(--red)', fields: () => ['restHR', 'maxHR'] },
  { key: 'body', label: 'Medidas', desc: 'Estimam o % de gordura (fórmula da Marinha)', color: 'var(--amber)', fields: (p) => (p.sex === 'f' ? ['neck', 'waist', 'hip'] : ['neck', 'waist']) },
  { key: 'routine', label: 'Rotina e Objetivo', short: 'Rotina', desc: 'Ajustam o gasto diário e a meta calórica', color: 'var(--lime)', fields: () => ['activity', 'goal', 'experience', 'sleep'] },
  { key: 'tests', label: 'Testes de Corrida', short: 'Testes', desc: 'Opcionais — refinam o VO₂máx', color: 'var(--cyan)', fields: () => ['cooper', 'best5k'] },
]

/** Faixas aceitas por campo numérico. `int` = só dígitos (teclado numérico). `req` = obrigatório. */
const RANGE = {
  age: { min: 12, max: 100, int: true, req: true, msg: 'Idade entre 12 e 100' },
  weight: { min: 25, max: 300, req: true, msg: 'Peso entre 25 e 300 kg' },
  height: { min: 100, max: 240, req: true, msg: 'Altura entre 100 e 240 cm' },
  restHR: { min: 30, max: 120, int: true, msg: 'Entre 30 e 120 bpm' },
  maxHR: { min: 120, max: 230, int: true, msg: 'Entre 120 e 230 bpm' },
  neck: { min: 20, max: 70, msg: 'Entre 20 e 70 cm' },
  waist: { min: 40, max: 200, msg: 'Entre 40 e 200 cm' },
  hip: { min: 50, max: 200, msg: 'Entre 50 e 200 cm' },
  sleep: { min: 3, max: 12, msg: 'Entre 3 e 12 h' },
  cooper: { min: 500, max: 5000, int: true, msg: 'Entre 500 e 5000 m' },
}
const REQUIRED = ['name', 'age', 'weight', 'height']
const REQ_LABEL = { name: 'Nome', age: 'Idade', weight: 'Peso', height: 'Altura' }

const empty = (v) => v === '' || v == null || (typeof v === 'string' && !v.trim())

/** Mensagem de erro do campo ('' = ok). Campo opcional vazio é ok. */
function fieldError(k, v) {
  if (k === 'name') return empty(v) ? 'Informe seu nome' : ''
  if (k === 'best5k') return empty(v) || parseDuration(v) ? '' : 'Use mm:ss (ex.: 27:30)'
  const r = RANGE[k]
  if (!r) return ''
  if (empty(v)) return r.req ? 'Obrigatório' : ''
  const n = +v
  return isFinite(n) && n >= r.min && n <= r.max ? '' : r.msg
}
const isReady = (p) => REQUIRED.every((k) => !fieldError(k, p[k]))
const isFilled = (p, k) => !empty(p[k]) && !fieldError(k, p[k])
const sectionProgress = (s, p) => {
  const f = s.fields(p)
  const n = f.filter((k) => isFilled(p, k)).length
  return { n, total: f.length, done: n === f.length }
}

/** Perfil limpo para gravar: campos opcionais inválidos ficam com o último valor salvo (não estragam os cálculos). */
function cleanProfile(p, saved) {
  const out = { ...p, name: String(p.name || '').trim() || p.name }
  for (const k of Object.keys(RANGE)) if (fieldError(k, p[k])) out[k] = saved[k] ?? ''
  if (fieldError('best5k', p.best5k)) out.best5k = saved.best5k ?? ''
  return out
}

export default function Profile({ onboarding, onDone }) {
  const { data, update, replaceData, user } = useStore()
  const [p, setP] = useState(data.profile)
  const [sec, setSec] = useState(0)
  const [status, setStatus] = useState(() => (isReady(data.profile) ? 'saved' : 'pending')) // 'saved' | 'saving' | 'pending' (falta obrigatório)
  const [touched, setTouched] = useState({})
  const [showErr, setShowErr] = useState(false)
  const [how, setHow] = useState(false)
  const root = useRef(null)
  const formRef = useRef(null)
  const saveBtn = useRef(null)
  const savedRef = useRef(data.profile) // último perfil gravado (para não regravar e para os opcionais inválidos)
  const prevH = useRef(0)
  const openedIncomplete = useRef(!sectionProgress(SECTIONS[0], data.profile).done)
  const ready = isReady(p)
  const S = SECTIONS[sec]
  // Zonas e Números calculam só com valores válidos (idade "9" no meio da digitação não vira FC máx 202)
  const calcP = useMemo(() => {
    const out = { ...p }
    for (const k of [...Object.keys(RANGE), 'best5k']) if (fieldError(k, p[k])) out[k] = ''
    return out
  }, [p])
  const [leaving, setLeaving] = useState(false) // Primeiro passo: saída animada em curso
  const exitTl = useRef(null)
  useEffect(() => () => exitTl.current?.kill(), [])

  const set = (k, v) => setP((x) => ({ ...x, [k]: v }))

  // ---------- gravação ----------
  const commit = (prof) => {
    if (!isReady(prof)) { setStatus('pending'); return false }
    const clean = cleanProfile(prof, savedRef.current)
    savedRef.current = clean
    update((d) => {
      const w = +clean.weight
      const t = ymd(new Date())
      if (w && +d.profile.weight !== w) {
        d.weights = (d.weights || []).filter((x) => x.date !== t)
        d.weights.push({ date: t, weight: w })
      } else if (w && !(d.weights || []).length) d.weights = [{ date: t, weight: w }]
      d.profile = clean
    })
    setStatus('saved')
    return true
  }
  // salvamento automático: 700 ms depois da última alteração
  useEffect(() => {
    if (p === savedRef.current) return
    if (!isReady(p)) { setStatus('pending'); return }
    setStatus('saving')
    const id = setTimeout(() => commit(p), 700)
    return () => clearTimeout(id)
  }, [p]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    if (leaving) return
    if (!isReady(p)) {
      setShowErr(true)
      goTo(0)
      requestAnimationFrame(() => {
        const bad = REQUIRED.find((k) => fieldError(k, p[k]))
        formRef.current?.querySelector(`[name="${bad}"]`)?.focus({ preventScroll: true })
      })
      // Primeiro passo: o que falta "treme" no checklist (só x; nada de transition CSS nesses itens)
      if (onboarding && !reduced()) {
        requestAnimationFrame(() => gsap.fromTo(root.current?.querySelectorAll('.pf-ready li.miss') || [], { x: 0 },
          { keyframes: { x: [-5, 5, -3, 3, 0] }, duration: 0.42, ease: 'none', clearProps: 'transform' }))
      }
      return
    }
    commit(p)
    burst(saveBtn.current, 'var(--lime)')
    if (!onboarding) return
    // saída do Primeiro passo: o título sobe pela máscara e o resto esmaece para cima; no fim o Shell troca a página
    setLeaving(true)
    if (reduced()) { onDone?.(); return }
    const q = (sel) => root.current.querySelectorAll(sel)
    exitTl.current = gsap.timeline({ defaults: { overwrite: 'auto' }, onComplete: () => onDone?.() })
      .to(q('.pf-head .h-rise'), { yPercent: -110, duration: 0.6, ease: 'expo.in' }, 0.12)
      .to(q('.pf-head .h-sub, .pf-nav, .pf-form, .pf-bottom'), { opacity: 0, y: -18, duration: 0.45, ease: 'power2.in', stagger: 0.05 }, 0.05)
      .to(q('.pf-ready, .pf-actions'), { opacity: 0, duration: 0.35, ease: 'power1.in' }, 0.4)
  }

  // ---------- navegação entre seções ----------
  const goTo = (i) => {
    if (i === sec) return
    prevH.current = formRef.current?.offsetHeight || 0
    openedIncomplete.current = !sectionProgress(SECTIONS[i], p).done
    setSec(i)
  }
  // avanço automático: a seção ativa acabou de ficar completa → próxima, depois de uma pausa sem digitar
  useEffect(() => {
    if (sec >= SECTIONS.length - 1 || !openedIncomplete.current) return
    if (!sectionProgress(SECTIONS[sec], p).done) return
    const id = setTimeout(() => goTo(sec + 1), 1100)
    return () => clearTimeout(id)
  }, [p, sec]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- animações ----------
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // entrada da página + seções de baixo conforme o scroll (mesma receita da Início)
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
        tl.from('.pf-head .h-rise', { yPercent: 110, duration: 1.1 })
          .from('.pf-head .h-sub', { opacity: 0, y: 12, duration: 0.8 }, 0.15)
          .from('.pf-in', { opacity: 0, y: 28, duration: 0.9, stagger: 0.07 }, 0.2)
          .from('.pf-tab', { opacity: 0, x: -12, duration: 0.7, stagger: 0.05 }, 0.3)
        for (const s of gsap.utils.toArray('.pf-bottom .h-sec')) {
          const st = { trigger: s, start: 'top 88%', once: true }
          const from = (sel, vars) => { const els = s.querySelectorAll(sel); if (els.length) gsap.from(els, { ...vars, scrollTrigger: st }) }
          from('.h-rise', { yPercent: 110, duration: 1.1, ease: 'expo.out' })
          from('.h-sub', { opacity: 0, y: 12, duration: 0.8, ease: 'expo.out', delay: 0.15 })
          from('.pf-zseg', { scaleX: 0, transformOrigin: 'left center', duration: 1, ease: 'power3.out', stagger: 0.08, delay: 0.2 })
          from('.h-anim', { opacity: 0, y: 24, duration: 0.9, ease: 'expo.out', stagger: 0.06, delay: 0.25 })
        }
      })
    }, root)
    return () => ctx.revert()
  }, [])

  // Primeiro passo: quando os 4 obrigatórios ficam válidos, o botão "acende" com um pulo curto
  const wasReady = useRef(ready)
  useLayoutEffect(() => {
    if (onboarding && ready && !wasReady.current && saveBtn.current && !reduced()) {
      gsap.fromTo(saveBtn.current, { scale: 0.94 }, { scale: 1, duration: 0.6, ease: 'back.out(3)', clearProps: 'transform' })
    }
    wasReady.current = ready
  }, [ready, onboarding])

  // troca de seção: o cartão vai da altura antiga para a nova e os campos entram em sequência
  const first = useRef(true)
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return }
    const form = formRef.current
    if (!form || reduced()) return
    const ctx = gsap.context(() => {
      if (prevH.current) gsap.fromTo(form, { height: prevH.current }, { height: 'auto', duration: 0.45, ease: 'power3.inOut', clearProps: 'height' })
      gsap.from('.pf-form-head > *, .pf-field, .pf-next', { opacity: 0, y: 14, duration: 0.45, ease: 'expo.out', stagger: 0.035, clearProps: 'opacity,transform' })
    }, form)
    return () => ctx.revert()
  }, [sec])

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
    e.target.value = ''
    if (!file) return
    file.text().then((txt) => {
      try {
        const d = JSON.parse(txt)
        if (!d.gym || !d.run || !d.logs) throw new Error()
        ask('Substituir todos os seus dados por este backup?', { ok: 'Substituir' }).then((ok) => {
          if (ok) { savedRef.current = d.profile; replaceData(d); setP(d.profile) }
        })
      } catch { notify('Arquivo inválido.') }
    })
  }

  const err = (k) => ((showErr || touched[k]) ? fieldError(k, p[k]) : '')
  const blur = (k) => () => {
    setTouched((t) => (t[k] ? t : { ...t, [k]: true }))
    if (k === 'best5k' && /^\d{3,4}$/.test(p.best5k || '')) set('best5k', p.best5k.slice(0, -2) + ':' + p.best5k.slice(-2))
  }
  const fp = { p, set, err, blur }
  const missing = REQUIRED.filter((k) => fieldError(k, p[k]))
  const firstName = String(p.name || '').trim().split(/\s+/)[0]

  return (
    <div className={'page pf' + (onboarding ? ' pf-onb' : '')} ref={root}>
      <header className="pf-head">
        <Title as="h1" className="xl pf-title">{onboarding ? 'Bem-vindo' : 'Meus Dados'}</Title>
        <p className="pf-sub h-sub">
          {onboarding
            ? <>{firstName && <b className="pf-hello">Olá, {firstName}. </b>}Antes de começar, conte um pouco sobre você. Para entrar bastam <b>nome, idade, peso e altura</b> — o resto é opcional e pode ficar para depois, mas deixa calorias, VO₂máx e zonas de treino mais precisos.</>
            : 'Só nome, idade, peso e altura são obrigatórios. Cada campo extra deixa calorias, VO₂máx e zonas de treino mais precisos.'}
        </p>
      </header>

      <div className="pf-top">
        <aside className="pf-aside">
          <SectionNav sec={sec} onGo={goTo} p={p} basicAlert={showErr && !ready} onboarding={onboarding} />
          {onboarding && <ReadyList p={p} missing={missing} showErr={showErr} />}
          <div className="pf-actions pf-in">
            <button ref={saveBtn} type="button" className={'tbtn pf-save' + (onboarding ? (ready ? ' ready' : ' wait') : '')} onClick={save}
              aria-describedby={onboarding ? 'pf-ready-t' : undefined}>
              {onboarding
                ? <>
                    <span className="pf-save-l">{leaving ? 'Entrando…' : 'Salvar e entrar'}</span>
                    {ready
                      ? <Icon name="chev" size={16} stroke={2.4} />
                      : <span className="pf-save-n" aria-hidden="true">{REQUIRED.length - missing.length}/{REQUIRED.length}</span>}
                  </>
                : <><Icon name="check" size={16} /> Salvar Perfil</>}
            </button>
            <button type="button" className="pf-how-link" onClick={() => setHow(true)} aria-label="Como calculamos?">
              <span className="pf-how-q" aria-hidden="true">?</span><span className="pf-how-t">Como calculamos?</span>
            </button>
          </div>
        </aside>

        <section className="pf-form h-card pf-in" ref={formRef} role="tabpanel" id="pf-panel" aria-labelledby={'pf-tab-' + S.key}>
          <form onSubmit={(e) => { e.preventDefault(); save() }} noValidate>
            <div className="pf-form-head">
              <div>
                <h2>{S.label}{onboarding && sec > 0 && <span className="pf-opt">opcional</span>}</h2>
                <p>{onboarding && sec > 0 ? S.desc + '. Pode preencher agora ou depois, no Perfil.' : S.desc}</p>
              </div>
              <AutoSave status={status} />
            </div>
            <div className={'pf-fields' + (S.key === 'body' && p.sex === 'f' ? ' three' : '')}>
              {S.key === 'basic' && <>
                <TextField {...fp} k="name" label="Nome" req span autoComplete="given-name" />
                <div className="pf-field pf-span">
                  <span className="pf-label">Sexo biológico <i className="pf-req-tag">obrigatório</i></span>
                  <Seg value={p.sex} onChange={(v) => set('sex', v)} options={[{ v: 'm', l: 'Masculino' }, { v: 'f', l: 'Feminino' }]} label="Sexo biológico" />
                  <span className="pf-hint">Usado nas fórmulas de metabolismo, % de gordura e no corpo 3D</span>
                </div>
                <NumField {...fp} k="age" label="Idade" unit="anos" req />
                <NumField {...fp} k="weight" label="Peso" unit="kg" req />
                <NumField {...fp} k="height" label="Altura" unit="cm" req />
              </>}
              {S.key === 'heart' && <>
                <NumField {...fp} k="restHR" label="FC de repouso" unit="bpm" hint="Meça ao acordar, ainda deitado" />
                <NumField {...fp} k="maxHR" label="FC máxima medida" unit="bpm" hint={`Se não souber, usamos 208 − 0,7 × idade${hrMax({ ...p, maxHR: '' }) ? ` (${hrMax({ ...p, maxHR: '' })} bpm)` : ''}`} />
              </>}
              {S.key === 'body' && <>
                <NumField {...fp} k="neck" label="Pescoço" unit="cm" hint="Logo abaixo do pomo de adão" />
                <NumField {...fp} k="waist" label="Cintura" unit="cm" hint="Na altura do umbigo" />
                {p.sex === 'f' && <NumField {...fp} k="hip" label="Quadril" unit="cm" hint="Parte mais larga dos glúteos" />}
              </>}
              {S.key === 'routine' && <>
                <SelectField {...fp} k="activity" label="Nível de atividade" options={ACTIVITY} num span />
                <div className="pf-field pf-span">
                  <span className="pf-label">Objetivo</span>
                  <div className="pf-choices" role="radiogroup" aria-label="Objetivo">
                    {GOALS.map((g) => (
                      <button key={g.v} type="button" role="radio" aria-checked={p.goal === g.v} className={'pf-choice' + (p.goal === g.v ? ' on' : '')} onClick={() => set('goal', g.v)}>{g.l}</button>
                    ))}
                  </div>
                </div>
                <SelectField {...fp} k="experience" label="Experiência na musculação" options={EXPERIENCE} />
                <NumField {...fp} k="sleep" label="Sono médio" unit="h/noite" />
              </>}
              {S.key === 'tests' && <>
                <NumField {...fp} k="cooper" label="Teste de Cooper" unit="m" hint="Metros percorridos em 12 minutos" />
                <TextField {...fp} k="best5k" label="Melhor tempo nos 5 km" unit="mm:ss" placeholder="27:30" hint="Ex.: 27:30" />
              </>}
            </div>
            <div className={'pf-next' + (onboarding && ready && sec > 0 ? ' has-skip' : '')}>
              {onboarding && ready && sec > 0 && (
                <button type="button" className="pf-skip" onClick={save}>Já dá para entrar: <b>pular e entrar</b> <Icon name="chev" size={16} /></button>
              )}
              {sec < SECTIONS.length - 1
                ? <button type="button" onClick={() => goTo(sec + 1)}>Próxima: <b>{SECTIONS[sec + 1].label}</b> <Icon name="chev" size={16} /></button>
                : <span className="pf-next-end"><Icon name="check" size={16} /> Última seção — tudo é salvo automaticamente</span>}
            </div>
            <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
          </form>
        </section>
      </div>

      <div className="pf-bottom">
        <Zones p={calcP} preview={onboarding} />
        <Numbers p={calcP} weights={data.weights} preview={onboarding} />
      </div>

      {!onboarding && (
        <footer className="pf-foot">
          <span>Seus dados</span>
          <button type="button" onClick={exportJson}><Icon name="download" size={14} /> {inArtifact() ? 'Copiar backup' : 'Exportar backup'}</button>
          <label><Icon name="upload" size={14} /> Importar backup<input type="file" accept="application/json" hidden onChange={importJson} /></label>
        </footer>
      )}

      <Modal open={how} onClose={() => setHow(false)} title="Como calculamos">
        <div className="pf-how">
          <p className="pf-how-lead">Todos os números desta página são <b>estimativas</b> a partir de fórmulas validadas na literatura:</p>
          <ul className="pf-sources">{SOURCES.map(([l, u]) => <li key={u}><a href={u} target="_blank" rel="noreferrer"><span>{l}</span><i aria-hidden="true">↗</i></a></li>)}</ul>
          <p className="pf-how-note">Todos os valores são estimativas para acompanhamento — não substituem avaliação médica ou teste ergoespirométrico.</p>
          {/* atribuição exigida pela CC BY-SA 4.0 (detalhes em public/models/ATTRIBUTION.md) */}
          <p className="pf-how-note credits">
            Corpo 3D: modelo derivado do{' '}
            <a href="https://github.com/LluisV/Z-Anatomy" target="_blank" rel="noreferrer">Z-Anatomy ↗</a>{' '}
            (Gauthier Kervyn, Marcin Zielinski, Lluís Vinent), baseado no{' '}
            <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/" target="_blank" rel="noreferrer">BodyParts3D ↗</a>{' '}
            © The Database Center for Life Science. Licença{' '}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0 ↗</a>.
            Modificado: seleção dos músculos, simplificação da malha, conversão para glTF e deformação para o corpo feminino.
          </p>
        </div>
      </Modal>
    </div>
  )
}

/* ---------- menu de seções ---------- */
function SectionNav({ sec, onGo, p, basicAlert, onboarding }) {
  const nav = useRef(null)
  const ind = useRef(null)
  const tabs = useRef([])
  const placed = useRef(false)
  // o indicador vai até a aba ativa (vertical no desktop, faixa horizontal no celular: x/y/w/h servem aos dois)
  useLayoutEffect(() => {
    const place = (animate) => {
      const t = tabs.current[sec]
      if (!t || !ind.current) return
      const to = { x: t.offsetLeft, y: t.offsetTop, width: t.offsetWidth, height: t.offsetHeight }
      const still = !animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (still) gsap.set(ind.current, to)
      else gsap.to(ind.current, { ...to, duration: 0.55, ease: 'expo.out', overwrite: 'auto' })
      // faixa horizontal: traz a aba ativa para a vista
      if (animate && nav.current.scrollWidth > nav.current.clientWidth) {
        nav.current.scrollTo({ left: t.offsetLeft - 16, behavior: still ? 'auto' : 'smooth' })
      }
    }
    place(placed.current)
    placed.current = true
    const ro = new ResizeObserver(() => place(false))
    ro.observe(nav.current)
    return () => ro.disconnect()
  }, [sec])

  const key = (e) => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!d) return
    e.preventDefault()
    const n = (sec + d + SECTIONS.length) % SECTIONS.length
    onGo(n)
    tabs.current[n]?.focus()
  }

  return (
    <nav className="pf-nav h-card pf-in" ref={nav} role="tablist" aria-orientation="vertical" aria-label="Seções do perfil" onKeyDown={key}>
      <span className="pf-ind" ref={ind} aria-hidden="true" />
      {SECTIONS.map((s, i) => {
        const pr = sectionProgress(s, p)
        const alert = s.key === 'basic' && basicAlert
        return (
          <Fragment key={s.key}>
          {/* Primeiro passo: separa o obrigatório (Básico) das seções opcionais */}
          {onboarding && i === 1 && <span className="pf-nav-sep" aria-hidden="true"><span>Opcionais</span></span>}
          <button id={'pf-tab-' + s.key} ref={(el) => (tabs.current[i] = el)} type="button" role="tab"
            aria-selected={i === sec} aria-controls="pf-panel" tabIndex={i === sec ? 0 : -1}
            className={'pf-tab' + (i === sec ? ' on' : '') + (alert ? ' alert' : '')} style={{ '--sc': s.color }} onClick={() => onGo(i)}>
            <span className="pf-tab-l">
              {s.short ? <><span className="pf-long">{s.label}</span><span className="pf-short">{s.short}</span></> : s.label}
            </span>
            <Progress {...pr} />
          </button>
          </Fragment>
        )
      })}
    </nav>
  )
}

/** Anel de progresso da seção; vira um check quando completa. */
function Progress({ n, total, done }) {
  const ring = useRef(null)
  const check = useRef(null)
  const was = useRef(done)
  const C = 2 * Math.PI * 7
  useLayoutEffect(() => {
    if (!ring.current) return
    const off = C * (1 - n / total)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.set(ring.current, { strokeDashoffset: off })
    else gsap.to(ring.current, { strokeDashoffset: off, duration: 0.6, ease: 'power2.out' })
  }, [n, total, C])
  useLayoutEffect(() => {
    if (done && !was.current && check.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.fromTo(check.current, { scale: 0, rotate: -40 }, { scale: 1, rotate: 0, duration: 0.55, ease: 'back.out(2.2)' })
    }
    was.current = done
  }, [done])
  return (
    <span className={'pf-prog' + (done ? ' done' : '')} aria-label={done ? 'completa' : `${n} de ${total} preenchidos`}>
      {done
        ? <span className="pf-check" ref={check}><Icon name="check" size={12} stroke={3} /></span>
        : <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="7" className="trk" /><circle ref={ring} cx="9" cy="9" r="7" className="arc" strokeDasharray={C} strokeDashoffset={C} /></svg>}
    </span>
  )
}

/** Primeiro passo: o que falta para entrar (os 4 obrigatórios). No celular some — a contagem vai no botão. */
function ReadyList({ p, missing, showErr }) {
  const done = REQUIRED.length - missing.length
  const ok = missing.length === 0
  return (
    <div className={'pf-ready pf-in' + (ok ? ' ok' : '')}>
      <p className="pf-ready-t" id="pf-ready-t" aria-live="polite">
        {ok ? <><b>Pronto para entrar</b><span>O resto é opcional</span></>
          : <><b>Para entrar</b><span>{done} de {REQUIRED.length}{missing.length === 1 ? ` · falta ${REQ_LABEL[missing[0]].toLowerCase()}` : ''}</span></>}
      </p>
      <ul>
        {REQUIRED.map((k) => {
          const has = !fieldError(k, p[k])
          return (
            <li key={k} className={has ? 'has' : 'miss' + (showErr ? ' bad' : '')}>
              <i aria-hidden="true">{has && <Icon name="check" size={10} stroke={3.2} />}</i>{REQ_LABEL[k]}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function AutoSave({ status }) {
  const map = { saved: ['Salvo', 'ok'], saving: ['Salvando…', 'busy'], pending: ['Preencha os obrigatórios', 'warn'] }
  const [l, c] = map[status]
  return <span className={'pf-autosave ' + c} role="status" aria-live="polite"><i aria-hidden="true" />{l}</span>
}

/* ---------- campos ---------- */
function FieldShell({ k, label, req, hint, error, span, unit, children }) {
  return (
    <div className={'pf-field' + (span ? ' pf-span' : '') + (error ? ' is-invalid' : '')}>
      <label className="pf-label" htmlFor={'pf-' + k}>{label} {req && <i className="pf-req-tag">obrigatório</i>}</label>
      <div className={'pf-input' + (unit ? ' has-unit' : '')}>
        {children}
        {unit && <span className="pf-unit" aria-hidden="true">{unit}</span>}
      </div>
      {error ? <span className="pf-hint pf-err" id={'pf-' + k + '-e'}>{error}</span> : hint && <span className="pf-hint">{hint}</span>}
    </div>
  )
}

/** Número com teclado numérico. Aceita vírgula (pt-BR), grava com ponto, mostra com vírgula. */
function NumField({ p, set, err, blur, k, label, unit, hint, req }) {
  const int = RANGE[k]?.int
  const error = err(k)
  const change = (e) => {
    let v = e.target.value.replace(',', '.')
    v = int ? v.replace(/\D/g, '') : v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
    set(k, v.slice(0, 6))
  }
  return (
    <FieldShell k={k} label={label} req={req} hint={hint} error={error} unit={unit}>
      <input id={'pf-' + k} name={k} type="text" inputMode={int ? 'numeric' : 'decimal'} autoComplete="off" enterKeyHint="next"
        value={String(p[k] ?? '').replace('.', ',')} onChange={change} onBlur={blur(k)}
        aria-invalid={!!error} aria-describedby={error ? 'pf-' + k + '-e' : undefined} aria-required={req || undefined} />
    </FieldShell>
  )
}

function TextField({ p, set, err, blur, k, label, unit, hint, req, span, placeholder, autoComplete = 'off' }) {
  const error = err(k)
  return (
    <FieldShell k={k} label={label} req={req} hint={hint} error={error} span={span} unit={unit}>
      <input id={'pf-' + k} name={k} type="text" autoComplete={autoComplete} placeholder={placeholder} enterKeyHint="next"
        value={p[k] || ''} onChange={(e) => set(k, k === 'best5k' ? e.target.value.replace(/[^\d:]/g, '').slice(0, 5) : e.target.value)} onBlur={blur(k)}
        aria-invalid={!!error} aria-describedby={error ? 'pf-' + k + '-e' : undefined} aria-required={req || undefined} />
    </FieldShell>
  )
}

function SelectField({ p, set, k, label, options, num, span }) {
  return (
    <FieldShell k={k} label={label} span={span}>
      <select id={'pf-' + k} name={k} value={p[k]} onChange={(e) => set(k, num ? +e.target.value : e.target.value)}>
        {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
    </FieldShell>
  )
}

/** Segmentado com "pílula" que desliza (GSAP) até a opção escolhida. */
function Seg({ value, onChange, options, label }) {
  const thumb = useRef(null)
  const placed = useRef(false)
  const idx = Math.max(0, options.findIndex((o) => o.v === value))
  useLayoutEffect(() => {
    const to = { xPercent: idx * 100 }
    if (!placed.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.set(thumb.current, to)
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

/* ---------- zonas cardíacas ---------- */
/** Selo "Prévia ao vivo" do Primeiro passo (Zonas e Números se montam enquanto o formulário é preenchido). */
const Live = () => <span className="pf-live"><i aria-hidden="true" />Prévia ao vivo</span>

function Zones({ p, preview }) {
  const zones = hrZones(p)
  const max = hrMax(p)
  return (
    <section className="h-sec pf-zones">
      <Title>Zonas Cardíacas</Title>
      <p className="pf-sec-sub h-sub">
        {preview && <Live />}
        {max ? <>FC máx <b>{max} bpm</b> · {p.restHR ? 'método Karvonen (com FC de repouso)' : '% da FC máx'}</>
          : preview ? 'As zonas aparecem aqui assim que você informar a idade.' : 'Informe sua idade para calcular as zonas.'}
      </p>
      {zones.length > 0 && (
        <div className="h-card pf-zcard h-anim">
          <div className="pf-zband" aria-hidden="true">
            {zones.map((z) => <span key={z.z} className="pf-zseg" style={{ '--z': `var(--pf-z${z.z}-fill)`, flexGrow: Math.max(1, z.hi - z.lo) }} />)}
          </div>
          <div className="pf-zticks" aria-hidden="true">
            {zones.map((z) => <span key={z.z} style={{ flexGrow: Math.max(1, z.hi - z.lo) }}>{z.lo}</span>)}
            <em>{zones[zones.length - 1].hi}</em>
          </div>
          <ul className="pf-zlist">
            {zones.map((z) => (
              <li key={z.z} style={{ '--z': `var(--pf-z${z.z})`, '--zf': `var(--pf-z${z.z}-fill)` }}>
                <b>Z{z.z}</b><span>{z.name}</span><em>{z.lo}–{z.hi} <small>bpm</small></em>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

/* ---------- números ---------- */
function Numbers({ p, weights, preview }) {
  const w = +p.weight || null
  const bf = bodyFatNavy(p)
  const b = bmr(p)
  const fiveK = parseDuration(p.best5k)
  const vo2s = useMemo(() => [vo2Uth(p), vo2Cooper(p), fiveK ? vdot(5, fiveK) : null].filter(Boolean), [p, fiveK])
  const vo2 = vo2s.length ? vo2s.reduce((a, v) => a + v, 0) / vo2s.length : null
  const bm = bmi(p)
  return (
    <section className="h-sec pf-nums">
      <Title>Números</Title>
      <p className="pf-sec-sub h-sub">{preview && <Live />}Estimativas que se atualizam enquanto você preenche.</p>
      <div className="h-stats pf-stats">
        <Kpi label="IMC" value={bm} decimals={1} hint={bmiLabel(bm) || '—'} color="var(--text)" />
        <Kpi label="% gordura" value={bf} decimals={1} suffix="%" hint={bf ? `Massa magra ${fmt(w * (1 - bf / 100), 1)} kg` : 'Preencha pescoço e cintura'} color="var(--amber)" />
        <Kpi label="Metabolismo basal" value={b?.value} suffix=" kcal" hint={b?.method || '—'} color="var(--cyan)" />
        <Kpi label="Gasto diário" value={tdee(p)} suffix=" kcal" hint="TMB × nível de atividade" color="var(--text)" />
        <Kpi label="Meta calórica" value={calorieTarget(p)} suffix=" kcal" hint={GOALS.find((g) => g.v === p.goal)?.l} color="var(--lime)" />
        <Kpi label="Proteína" value={w ? w * 1.6 : null} suffix={w ? `–${Math.round(w * 2.2)} g` : ''} hint="1,6–2,2 g/kg/dia" color="var(--text)" />
        <Kpi label="Água" value={w ? (w * 35) / 1000 : null} decimals={1} suffix=" L" hint="~35 ml/kg/dia" color="var(--cyan)" />
        <Kpi label="VO₂máx" value={vo2} decimals={1} hint={vo2 ? `${vo2Class(vo2, p.sex)} · ${vo2s.length} método(s)` : 'Informe FC de repouso ou um teste'} color="var(--violet)" />
        {weights?.length > 1 && (
          <div className="kpi pf-weight h-anim" style={{ '--k': 'var(--lime)' }}>
            <span className="kpi-label">Histórico de peso</span>
            <WeightLine pts={weights.slice(-24)} />
          </div>
        )}
      </div>
    </section>
  )
}

function WeightLine({ pts }) {
  const W = 300, H = 80
  const ws = pts.map((x) => x.weight)
  const lo = Math.min(...ws) - 1, hi = Math.max(...ws) + 1
  const xy = pts.map((x, i) => [8 + (i / (pts.length - 1)) * (W - 16), H - 10 - ((x.weight - lo) / (hi - lo)) * (H - 26)])
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="weight-line" role="img" aria-label={`Peso de ${fmt(ws[0], 1)} para ${fmt(ws[ws.length - 1], 1)} kg`}>
      <polyline points={xy.map((x) => x.join(',')).join(' ')} />
      {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3"><title>{pts[i].date}: {pts[i].weight} kg</title></circle>)}
      <text x="8" y="10">{fmt(ws[0], 1)} kg</text>
      <text x={W - 8} y="10" textAnchor="end">{fmt(ws[ws.length - 1], 1)} kg</text>
    </svg>
  )
}
