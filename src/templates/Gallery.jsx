import { useState } from 'react'
import { TEMPLATES, go, linkTo, exitToApp } from './shared/routes'

/** Link interno: muda a rota sem recarregar (Ctrl/⌘+clique continua abrindo em outra aba). */
function TplLink({ route, children, ...rest }) {
  const onClick = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    go(route)
  }
  return <a href={linkTo(route)} onClick={onClick} {...rest}>{children}</a>
}

export default function Gallery() {
  const ready = TEMPLATES.filter((t) => t.ready)
  const [pair, setPair] = useState([ready[0]?.id || '01', ready[1]?.id || ready[0]?.id || '02'])
  const setSide = (i, id) => setPair((p) => p.map((v, j) => (j === i ? id : v)))
  return (
    <main className="tpl-gallery">
      <header className="tg-head">
        <p className="tg-kicker">Stoned Gym · laboratório de design</p>
        <h1>Cinco caminhos para o mesmo app</h1>
        <p className="tg-lead">Cada template redesenha a navegação, a tela inicial e uma tela interna com os seus dados. Nada do que você fizer aqui é salvo.</p>
        <button type="button" className="tg-back" onClick={exitToApp}>Voltar para o app</button>
      </header>

      <ol className="tg-list">
        {TEMPLATES.map((t) => (
          <li key={t.id} className={'tg-card tg-' + t.slug + (t.ready ? '' : ' is-soon')}>
            <span className="tg-num" aria-hidden="true">{t.id}</span>
            <h2>{t.name}</h2>
            <dl>
              <div><dt>Navegação</dt><dd>{t.nav}</dd></div>
              <div><dt>Skill que lidera</dt><dd>{t.lead}</dd></div>
            </dl>
            {t.ready
              ? <TplLink route={{ tpl: t.id }} className="tg-open">Abrir o template <span aria-hidden="true">→</span></TplLink>
              : <span className="tg-soon">Em construção</span>}
          </li>
        ))}
      </ol>

      <section className="tg-compare" aria-labelledby="tg-compare-h">
        <h2 id="tg-compare-h">Comparar lado a lado</h2>
        <div className="tg-compare-row">
          {[0, 1].map((i) => (
            <label key={i}>
              <span>{i ? 'Direita' : 'Esquerda'}</span>
              <select value={pair[i]} onChange={(e) => setSide(i, e.target.value)}>
                {TEMPLATES.map((t) => <option key={t.id} value={t.id} disabled={!t.ready}>{t.id} · {t.name}</option>)}
              </select>
            </label>
          ))}
          <TplLink route={{ compare: pair }} className="tg-open" aria-disabled={pair[0] === pair[1] || undefined}>Comparar</TplLink>
        </div>
        <p className="tg-note">Dois templates com 3D ao mesmo tempo usam duas cenas WebGL; em máquinas mais fracas, compare um de cada vez.</p>
      </section>
    </main>
  )
}

export function Compare({ ids }) {
  return (
    <main className="tpl-compare">
      <header>
        <TplLink route={{}} className="tg-back">← Galeria</TplLink>
        <span>{ids.map((id) => TEMPLATES.find((t) => t.id === id)?.name).join('  ×  ')}</span>
      </header>
      <div className="tpl-compare-panes">
        {ids.map((id) => (
          <iframe key={id} title={TEMPLATES.find((t) => t.id === id)?.name} src={linkTo({ tpl: id, embed: true })} />
        ))}
      </div>
    </main>
  )
}
