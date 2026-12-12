import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { StoreProvider, useStore } from './store'
import Auth from './pages/Auth'
import Home from './pages/Home'
import Diet from './pages/Diet'
import Profile from './pages/Profile'
import { Gym, Run } from './pages/Training'
import { Icon } from './components/ui'
import TopNav from './components/TopNav'
import Backdrop from './components/Backdrop'
import Loader from './components/Loader'
import { onSyncStatus } from './lib/storage'

const NAV = [
  ['home', 'Início'],
  ['gym', 'Treinos'],
  ['run', 'Corrida'],
  ['diet', 'Dieta'],
  ['profile', 'Perfil'],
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
  const { user, data, booting, logout } = useStore()
  const [page, setPage] = useState('home')
  const main = useRef(null)
  useEffect(() => { setPage('home') }, [user])
  const missing = !!data && !(data.profile.name && data.profile.age && data.profile.weight && data.profile.height)
  // O Perfil salva sozinho: assim que nome/idade/peso/altura são gravados, `missing` vira false no meio do
  // preenchimento. A trava mantém o Primeiro passo aberto até o usuário clicar em "Salvar e entrar" (onDone).
  const [onbUser, setOnbUser] = useState(null) // usuário que está no Primeiro passo
  if (missing && user && onbUser !== user) setOnbUser(user) // ajuste durante o render (padrão do React), sem effect
  const needsProfile = missing || (!!user && onbUser === user)

  useLayoutEffect(() => {
    if (!main.current) return
    // clearProps: um transform que sobra no <main> quebraria o position: fixed/sticky de quem está dentro
    gsap.fromTo(main.current, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out', clearProps: 'transform' })
    window.scrollTo({ top: 0, behavior: 'instant' })
    // needsProfile: ao sair do Primeiro passo `page` já era 'home' (não muda) — sem ele a Início abria
    // com a rolagem que o usuário tinha no formulário
  }, [page, user, needsProfile])

  if (booting) return <div className="boot"><span>STONED GYM</span></div>
  if (!user || !data) return <Auth />

  return (
    <div className="shell">
      <Backdrop />
      <TopNav nav={NAV} page={needsProfile ? 'profile' : page} onGo={setPage} locked={needsProfile} user={user} onLogout={logout} /*status={<SyncBadge />} */ />
      <main ref={main} key={page + String(needsProfile)} className={page === 'home' && !needsProfile ? 'main-home' : ''}>
        {needsProfile ? <Profile onboarding onDone={() => { setOnbUser(null); setPage('home') }} />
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
