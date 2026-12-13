import { runMeta } from './shared'

/** Tipo de corrida: sigla + nome, na cor da zona (a sigla é a pista além da cor). `short` mostra só a sigla. */
export default function TypeChip({ type, short = false, className = '' }) {
  const m = runMeta(type)
  return (
    <span className={'rn-type ' + className} style={{ '--z': `var(--pf-z${m.z})` }} title={short ? `${type} · zona ${m.z}` : undefined}>
      <b>{m.abbr}</b>{!short && <span>{type}</span>}
    </span>
  )
}
