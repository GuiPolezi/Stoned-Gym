import { useSyncExternalStore } from 'react'

/*
 * Rotas dos templates (o app não tem roteador):
 *   /templates                      galeria
 *   /templates?comparar=01,05       dois templates lado a lado
 *   /templates/05[/treinos]         um template e a tela dele
 * Em builds estáticas (artifact) as mesmas rotas vivem no hash: #/templates/05/treinos.
 */

export const TEMPLATES = [
  { id: '01', slug: 'editorial', name: 'Editorial Cinemático', nav: 'Overlay em tela cheia', lead: 'top-design', ready: false },
  { id: '02', slug: 'imersivo-3d', name: 'Mundo Imersivo 3D', nav: 'Dock flutuante', lead: 'motion-pages', ready: false },
  { id: '03', slug: 'premium', name: 'Premium Silencioso', nav: 'Pílula no topo', lead: 'design-taste-frontend', ready: false },
  { id: '04', slug: 'experimental', name: 'Experimental Tipográfico', nav: '⌘K + cantos', lead: 'awwwards-animations', ready: false },
  { id: '05', slug: 'evolucao', name: 'Evolução do Sistema Atual', nav: 'Top nav + dropdowns', lead: 'design-taste-frontend', ready: true },
]

/** [chave interna, trecho da URL, rótulo, ícone] — os mesmos 5 itens do menu atual (App.jsx) */
export const SCREENS = [
  ['home', 'inicio', 'Início', 'home'],
  ['gym', 'treinos', 'Treinos', 'dumbbell'],
  ['run', 'corrida', 'Corrida', 'run'],
  ['diet', 'dieta', 'Dieta', 'apple'],
  ['profile', 'perfil', 'Perfil', 'user'],
]
const BY_SLUG = Object.fromEntries(SCREENS.map(([k, s]) => [s, k]))
const SLUG = Object.fromEntries(SCREENS.map(([k, s]) => [k, s]))

const hashMode = () => location.hash.startsWith('#/templates')

const rawRoute = () => (hashMode() ? location.hash.slice(1) : location.pathname + location.search)

/** ?demo na rota atual: força a conta de demonstração (e passa adiante na navegação). */
export const wantsDemo = () => new URLSearchParams(rawRoute().split('?')[1] || '').has('demo')

export function readRoute() {
  const [path, query = ''] = rawRoute().split('?')
  const m = path.replace(/\/+$/, '').match(/^\/templates(?:\/(\d\d))?(?:\/([a-z-]+))?$/)
  const params = new URLSearchParams(query)
  const compare = (params.get('comparar') || '').split(',').filter((id) => TEMPLATES.some((t) => t.id === id))
  return {
    tpl: m?.[1] && TEMPLATES.some((t) => t.id === m[1]) ? m[1] : null,
    screen: BY_SLUG[m?.[2]] || 'home',
    compare: compare.length === 2 ? compare : null,
    embed: params.has('embed'),
  }
}

export function routeHref({ tpl = null, screen = 'home', compare = null, embed = false } = {}) {
  let path = '/templates'
  if (tpl) path += `/${tpl}` + (screen && screen !== 'home' ? `/${SLUG[screen]}` : '')
  const q = new URLSearchParams()
  if (compare) q.set('comparar', compare.join(','))
  if (embed) q.set('embed', '')
  if (wantsDemo()) q.set('demo', '')
  const qs = q.toString().replace(/=(&|$)/g, '$1')
  return path + (qs ? '?' + qs : '')
}

/** href para <a>/<iframe> no modo de rota atual (caminho ou hash). */
export const linkTo = (route) => (hashMode() ? '#' : '') + routeHref(route)

export function go(route) {
  const href = routeHref(route)
  if (hashMode()) location.hash = href
  else history.pushState(null, '', href)
  window.dispatchEvent(new Event('tpl:route'))
}

function subscribe(cb) {
  window.addEventListener('popstate', cb)
  window.addEventListener('hashchange', cb)
  window.addEventListener('tpl:route', cb)
  return () => {
    window.removeEventListener('popstate', cb)
    window.removeEventListener('hashchange', cb)
    window.removeEventListener('tpl:route', cb)
  }
}
const snapshot = () => location.pathname + location.search + location.hash

/** Rota atual, reativa a voltar/avançar do navegador. */
export function useRoute() {
  useSyncExternalStore(subscribe, snapshot)
  return readRoute()
}

/** Volta para o app de verdade (fora dos templates). */
export const exitToApp = () => { location.href = import.meta.env.BASE_URL }

/** Caminho do modelo 3D a partir da raiz do app (as rotas /templates/xx mudam o diretório relativo). */
export const MODEL_URL = import.meta.env.BASE_URL + 'models/anatomy.glb'
