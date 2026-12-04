import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { StoreProvider, useStore } from './store'
import Auth from './pages/Auth'
import Home from './pages/Home'
import Diet from './pages/Diet'
import Profile from './pages/Profile'
import { Gym, Run } from './pages/Training'
import { Icon, ThemeToggle } from './components/ui'
import Loader from './components/Loader'
import { onSyncStatus } from './lib/storage'

const NAV = [
  ['home', 'Início', 'home'],
  ['gym', 'Treinos', 'dumbbell'],
  ['run', 'Corrida', 'run'],
  ['diet', 'Dieta', 'apple'],
  ['profile', 'Perfil', 'user'],
]

function SyncBadge() {
  const [s, setS] = useState('local')
  useEffect(() => onSyncStatus(setS), [])
  const map = {
    local: ['Salvo neste navegador', ''],
    cloud: ['Sincronizado na nuvem', 'ok'],
    'cloud-saving': ['Salvando…', 'busy'],
    'cloud-error': ['Falha ao sincronizar', 'bad'],
    'local-full': ['Armazenamento cheio', 'bad'],
  }
  const [l, c] = map[s] || map.local
  return <span className={'sync ' + c}><Icon name="cloud" size={14} />{l}</span>
}

function Shell() {
  const { user, data, booting } = useStore()
  const [page, setPage] = useState('home')
  const main = useRef(null)
  useEffect(() => { setPage('home') }, [user])
  const needsProfile = data && !(data.profile.name && data.profile.age && data.profile.weight && data.profile.height)

  useLayoutEffect(() => {
    if (!main.current) return
    gsap.fromTo(main.current, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out' })
    window.scrollTo({ top: 0 })
  }, [page, user])

  if (booting) return <div className="boot"><span>STONED GYM</span></div>
  if (!user || !data) return <Auth />

  return (
    <div className="shell">
      <aside className="side">
        <div className="logo"><span>STONED</span><b>GYM</b></div>
        <nav>
          {NAV.map(([k, l, ic]) => (
            <button key={k} className={page === k && !needsProfile ? 'on' : ''} disabled={needsProfile} onClick={() => setPage(k)}><Icon name={ic} size={20} /><span>{l}</span></button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="me"><i>{(data.profile.name || user)[0]?.toUpperCase()}</i><div><b>{data.profile.name || user}</b><span>@{user}</span></div></div>
          <div className="side-tools"><SyncBadge /><ThemeToggle /></div>
        </div>
      </aside>
      <main ref={main} key={page + String(needsProfile)}>
        {needsProfile ? <Profile onboarding onDone={() => setPage('home')} />
          : page === 'home' ? <Home go={setPage} />
          : page === 'gym' ? <Gym />
          : page === 'run' ? <Run />
          : page === 'diet' ? <Diet />
          : <Profile />}
      </main>
    </div>
  )
}

export default function App() {
  // A tela de carregamento roda sozinha (a cada abertura/recarga do site): o app só monta depois que ela sai,
  // para nada ficar por baixo disputando GPU/CPU com a animação nem receber scroll, foco ou cliques.
  const [loading, setLoading] = useState(true)
  return (
    <StoreProvider>
      {loading ? <Loader onDone={() => setLoading(false)} /> : <Shell />}
    </StoreProvider>
  )
}
