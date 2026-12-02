import { Suspense, lazy, useEffect } from 'react'
import { TemplateStore } from './shared/data'
import { TEMPLATES, useRoute } from './shared/routes'
import Gallery, { Compare } from './Gallery'
import './gallery.css'

// cada template é um chunk próprio: abrir um não carrega os outros
const LOADERS = {
  '01': lazy(() => import('./01-editorial/T01')),
  '02': lazy(() => import('./02-imersivo/T02')),
  '03': lazy(() => import('./03-premium/T03')),
  '04': lazy(() => import('./04-experimental/T04')),
  '05': lazy(() => import('./05-evolucao/T05')),
}

export default function TemplatesApp() {
  const route = useRoute()
  const meta = TEMPLATES.find((t) => t.id === route.tpl)
  const View = route.tpl ? LOADERS[route.tpl] : null

  useEffect(() => {
    document.title = meta ? `${meta.name} · Templates · Stoned Gym` : 'Templates · Stoned Gym'
  }, [meta])

  if (route.compare) return <Compare ids={route.compare} />
  if (!View) return <Gallery />
  return (
    <TemplateStore>
      <Suspense fallback={<div className="tpl-loading" role="status">Carregando o template…</div>}>
        <View screen={route.screen} />
      </Suspense>
    </TemplateStore>
  )
}
