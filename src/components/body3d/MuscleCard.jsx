import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { Icon } from '../ui'
import { MUSCLES } from '../../lib/muscles'
import { DAYS_SHORT } from '../../lib/dates'

const MAX = 6 // exercícios listados antes do "+N"

const dose = ({ sets, reps }) => (sets ? `${sets}×${reps || '?'}` : reps || '')

/** "Seg, Qui · 4×8" quando a dose é a mesma; senão cada dia com a sua ("Seg 5×5 · Qui 4×8"). */
function when(days) {
  const doses = days.map(dose)
  if (doses.every((d) => d === doses[0])) {
    const names = days.map((d) => DAYS_SHORT[d.day]).join(', ')
    return doses[0] ? `${names} · ${doses[0]}` : names
  }
  return days.map((d, i) => `${DAYS_SHORT[d.day]}${doses[i] ? ` ${doses[i]}` : ''}`).join(' · ')
}

/** Linha de estado do músculo (mesmo texto do tooltip). */
export function StatusLines({ group, st }) {
  return (
    <>
      {group && !st && <span>Pronto para treinar</span>}
      {st?.level === 'recovering' && <span className="red">Recuperando · ~{Math.max(1, st.left)}h restantes</span>}
      {st?.level === 'week' && <span className="amber">Treinado nesta semana · recuperado</span>}
      {st?.weekSets > 0 && <span>{st.weekSets} séries nesta semana</span>}
    </>
  )
}

/**
 * Card do músculo selecionado no corpo 3D: estado, volume da semana e os exercícios do plano
 * que trabalham o grupo. Fecha no X, no Esc ou clicando fora do corpo.
 */
export default function MuscleCard({ info, st, exercises = [], onClose, onPlan }) {
  const ref = useRef(null)
  const group = MUSCLES[info.key]
  const side = info.side === 'L' ? 'esquerdo' : info.side === 'R' ? 'direito' : ''

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(ref.current, { autoAlpha: 0, x: 16, duration: 0.35, ease: 'power3.out' })
    }, ref)
    return () => ctx.revert()
  }, [info.id])

  const shown = exercises.slice(0, MAX)
  return (
    <aside className="body3d-card" ref={ref} aria-label={`Músculo selecionado: ${info.part || group?.label || ''}`}>
      <button className="icon-btn card-x" onClick={onClose} title="Fechar (Esc)" aria-label="Fechar"><Icon name="x" size={16} /></button>
      <b className="card-title">{info.part || group?.label}</b>
      <span className="dim">{group ? group.label : 'Fora dos grupos de treino'}{side && ` · ${side}`}</span>
      <div className="card-status"><StatusLines group={group} st={st} /></div>
      {st?.src && st.level === 'recovering' && <span className="dim">{st.src}</span>}
      {group && (
        <>
          <span className="eyebrow">No seu plano</span>
          {shown.length ? (
            <ul className="card-ex">
              {shown.map((e) => (
                <li key={e.name}>
                  <span>{e.name}</span>
                  <em>
                    {e.current && e.days.length ? when(e.days) : `em ${e.blocks.join(', ')}`}
                  </em>
                </li>
              ))}
            </ul>
          ) : (
            <span className="dim">Nenhum exercício do plano trabalha este grupo.</span>
          )}
          {exercises.length > MAX && <span className="dim">+{exercises.length - MAX} outros</span>}
          {onPlan && <button className="linkish" onClick={onPlan}>Abrir plano de treino →</button>}
        </>
      )}
      {!group && <span className="dim">Esse músculo aparece no modelo, mas não entra nos grupos acompanhados pelos treinos.</span>}
    </aside>
  )
}
