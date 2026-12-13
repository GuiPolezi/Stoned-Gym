import { useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useStore } from '../../store'
import { DAYS, addDays, dow, mondayOf, today, ymd } from '../../lib/dates'
import { blockFor, hasRun, suggestedMinutes } from '../../lib/model'
import { durStr, fmt } from '../../lib/calc'
import { Icon, Title, Toggle } from '../ui'
import { plural, reduced, useBlockOps } from '../plan/shared'
import BlockTabs, { BlockPanel } from '../plan/BlockTabs'
import BlockBar from '../plan/BlockBar'
import BlockForm from '../plan/BlockForm'
import { RunDayForm } from './RunForms'
import TypeChip from './TypeChip'
import { RUN_ORDER, runBlockSummary, runMeta, zColor } from './shared'

/** Rotina da corrida: abas de blocos, barra do bloco (com km por tipo) e a semana (≥1101: 7 colunas; ≤1100: lista). */
export default function RunRoutine() {
  const { data } = useStore()
  const R = data.run
  const t = today()
  const curId = blockFor(R, t)?.id
  const [sel, setSel] = useState(curId)
  const block = R.blocks.find((b) => b.id === sel) || R.blocks[0]
  const [blockForm, setBlockForm] = useState(null) // 'new' | bloco
  const [dayForm, setDayForm] = useState(null) // índice do dia
  const week = useRef(null)
  const bar = useRef(null)

  const ops = useBlockOps('run', block, setSel)
  const upDay = (i, fn) => ops.upBlock((b) => fn(b.days[i]))
  const sum = runBlockSummary(block)
  const isDefault = R.defaultBlock === block.id
  const monday = mondayOf(t)
  const isCur = block.id === curId
  const maxKm = Math.max(1, ...block.days.map((d) => (hasRun(d) ? +d.distance : 0)))

  const saveBlock = (f) => { ops.save(f, blockForm === 'new'); setBlockForm(null) }
  const saveDay = (v) => { upDay(dayForm, (d) => Object.assign(d, v)); setDayForm(null) }
  const restDay = () => { upDay(dayForm, (d) => { d.rest = true }); setDayForm(null) }
  // desligar Descanso num dia sem plano abre o formulário (o dia só deixa de ser descanso ao salvar)
  const setRest = (i, v) => {
    const d = block.days[i]
    if (!v && !(+d.distance > 0)) { setDayForm(i); return }
    upDay(i, (x) => { x.rest = v })
  }

  // trocar de bloco: barra e dias entram, barras de km crescem
  const first = useRef(true)
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return }
    if (reduced() || !week.current) return
    const ctx = gsap.context(() => {
      gsap.from('.rn-day', { y: 12, opacity: 0, duration: 0.5, ease: 'expo.out', stagger: 0.04, clearProps: 'opacity,transform' })
      gsap.from('.rn-kmbar i', { scaleX: 0, transformOrigin: 'left center', duration: 0.8, ease: 'power3.out', stagger: 0.04, delay: 0.1 })
    }, week)
    const ctx2 = gsap.context(() => {
      gsap.from('.tr-blockbar > *', { y: 12, opacity: 0, duration: 0.5, ease: 'expo.out', stagger: 0.04, clearProps: 'opacity,transform' })
      gsap.from('.rn-stack i', { scaleX: 0, transformOrigin: 'left center', duration: 0.8, ease: 'power3.out', delay: 0.1 })
    }, bar)
    return () => { ctx.revert(); ctx2.revert() }
  }, [block.id])

  const types = RUN_ORDER.filter((x) => sum.byType[x]).concat(Object.keys(sum.byType).filter((x) => !RUN_ORDER.includes(x)))

  return (
    <section className="h-sec rn-routine">
      <Title>Rotina</Title>
      <p className="pf-sec-sub h-sub">Cada bloco é uma semana-modelo de corridas. Em <b>Semanas do mês</b> você escolhe qual vale em cada semana.</p>

      <BlockTabs area="run" blocks={R.blocks} sel={block.id} curId={curId} defaultId={R.defaultBlock} onSelect={setSel} onNew={() => setBlockForm('new')} />

      <BlockPanel area="run" blockId={block.id}>
        <div ref={bar}>
          <BlockBar block={block} isDefault={isDefault} onDefault={ops.makeDefault} onEdit={() => setBlockForm(block)} onDup={ops.dup} onDelete={ops.remove}>
            <p className="tr-meta">
              <span><b>{block.type || 'Bloco'}</b></span>
              <span className="dot"><b>{fmt(sum.km, 1)} km</b>/sem.</span>
              <span className="dot">{plural(sum.runs, 'corrida', 'corridas')}</span>
              {sum.runs > 0 && <span className="dot">maior {fmt(sum.longest, 1)} km</span>}
              {sum.runs > 0 && <span className="dot">carga {fmt(sum.load)}</span>}
            </p>
            {sum.km > 0 && (
              <div className="rn-stackw">
                <div className="rn-stack" role="img" aria-label={'Km por tipo: ' + types.map((x) => `${x} ${fmt(sum.byType[x], 1)} km`).join(', ')}>
                  {types.map((x) => <i key={x} style={{ width: `${(sum.byType[x] / sum.km) * 100}%`, '--z': zColor(x) }} />)}
                </div>
                <ul className="rn-stack-leg" aria-hidden="true">
                  {types.map((x) => <li key={x} style={{ '--z': zColor(x) }}><i /><b>{runMeta(x).abbr}</b> {fmt(sum.byType[x], 1)} km</li>)}
                </ul>
              </div>
            )}
          </BlockBar>
        </div>

        <ol className="rn-week" ref={week}>
          {block.days.map((day, i) => {
            const run = hasRun(day)
            const done = isCur && data.logs[ymd(addDays(monday, i))]?.run
            const isToday = i === dow(t)
            const cls = 'rn-day h-anim' + (run ? '' : ' is-rest') + (isToday ? ' is-today' : '') + (done ? ' is-done' : '')
            return (
              <li key={block.id + i} className={cls} style={run ? { '--z': zColor(day.type) } : undefined}>
                <div className="rn-day-top">
                  <span className="rn-dow">{DAYS[i]}</span>
                  {isToday && <em className="tr-hojepill rn-hojepill">Hoje</em>}
                  {done && <i className="rn-donedot" title="Corrida feita"><Icon name="check" size={11} stroke={3} /><span className="tr-vh">corrida feita</span></i>}
                </div>
                {run ? (
                  <button type="button" className="rn-day-main" onClick={() => setDayForm(i)} aria-label={`Editar corrida de ${DAYS[i].toLowerCase()}: ${day.type}, ${fmt(+day.distance, 1)} km`}>
                    <TypeChip type={day.type} />
                    <span className="rn-km"><b>{fmt(+day.distance, 1)}</b> km</span>
                    <span className="rn-pace">{day.pace ? <>alvo <b>{day.pace}</b>/km</> : 'sem pace alvo'} · ~{durStr(suggestedMinutes(day))}</span>
                    {day.notes && <span className="rn-notes">{day.notes}</span>}
                    <span className="rn-kmbar" aria-hidden="true"><i style={{ width: `${(+day.distance / maxKm) * 100}%` }} /></span>
                  </button>
                ) : (
                  <p className="rn-rest-line"><Icon name="moon" size={15} /> <b>Descanso</b>{+day.distance > 0 && <span>{fmt(+day.distance, 1)} km guardados</span>}</p>
                )}
                <div className="rn-day-tog"><Toggle checked={!run && (day.rest || !(+day.distance > 0))} label="Descanso" onChange={(v) => setRest(i, v)} /></div>
              </li>
            )
          })}
        </ol>
      </BlockPanel>

      {blockForm && <BlockForm area="run" initial={blockForm === 'new' ? null : blockForm} onSave={saveBlock} onClose={() => setBlockForm(null)}
        onRemove={blockForm === 'new' ? null : async () => { if (await ops.remove()) setBlockForm(null) }} />}
      {dayForm != null && (
        <RunDayForm initial={block.days[dayForm]} dayLabel={DAYS[dayForm]} onSave={saveDay} onClose={() => setDayForm(null)}
          onRest={hasRun(block.days[dayForm]) ? restDay : null} />
      )}
    </section>
  )
}
